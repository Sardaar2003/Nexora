import mongoose from 'mongoose';
import { Order } from '../models/Order.js';
import { User } from '../models/User.js';
import { Group } from '../models/Group.js';
import { ApiLog } from '../models/ApiLog.js';
import { IUser } from '../models/User.js';
import { categorizeOrderFailure } from '../utils/failureCategorizer.js';

export class AnalyticsService {
  static async getDashboardMetrics(user: IUser, rangeDays = 30) {
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - rangeDays);

    const baseFilter: Record<string, any> = {
      createdAt: { $gte: startDate },
    };

    if (user.role === 'USER') {
      baseFilter.userId = user._id;
      return this.getUserMetrics(user._id, baseFilter, rangeDays);
    } else if (user.role === 'MANAGER') {
      baseFilter.groupId = { $in: user.groupIds };
      return this.getManagerMetrics(user.groupIds, baseFilter, rangeDays);
    } else {
      return this.getAdminMetrics(baseFilter, rangeDays);
    }
  }

  static async getFailureCategoryMetrics(
    user: IUser,
    rangeDays = 30,
    categoryFilter?: string,
    orderTypeFilter?: string
  ) {
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - rangeDays);

    const filter: Record<string, any> = {
      createdAt: { $gte: startDate },
      status: { $in: ['FAILED', 'DECLINED', 'VIOLATED'] },
    };

    if (user.role === 'USER') {
      filter.userId = user._id;
    } else if (user.role === 'MANAGER') {
      filter.groupId = { $in: user.groupIds };
    }

    if (orderTypeFilter) {
      filter.orderType = orderTypeFilter;
    }

    const failureOrders = await Order.find(filter)
      .populate('userId', 'firstName lastName email')
      .populate('groupId', 'name code')
      .sort({ createdAt: -1 });

    // Category breakdown map
    const categoryCounts: Record<string, number> = {
      POLICY_DUPLICATE_VIOLATION: 0,
      GATEWAY_DECLINED: 0,
      GATEWAY_EXECUTION_FAILURE: 0,
      SCHEMA_VALIDATION_ERROR: 0,
      SYSTEM_TIMEOUT_ERROR: 0,
      AUTH_PERMISSION_DENIED: 0,
    };

    const typeCounts: Record<string, number> = {};

    // Trend map by date & category
    const trendMap: Record<string, Record<string, any>> = {};
    for (let i = rangeDays - 1; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const dateStr = d.toISOString().split('T')[0];
      trendMap[dateStr] = {
        date: dateStr,
        totalFailures: 0,
        POLICY_DUPLICATE_VIOLATION: 0,
        GATEWAY_DECLINED: 0,
        GATEWAY_EXECUTION_FAILURE: 0,
        SCHEMA_VALIDATION_ERROR: 0,
        SYSTEM_TIMEOUT_ERROR: 0,
        AUTH_PERMISSION_DENIED: 0,
      };
    }

    const categorizedList: Array<any> = [];

    failureOrders.forEach(ord => {
      let cat = ord.executionDetails?.failureCategory;
      if (!cat) {
        cat = categorizeOrderFailure(
          ord.status,
          ord.executionDetails?.lastError,
          ord.status === 'VIOLATED' ? 409 : 400
        ) || 'GATEWAY_EXECUTION_FAILURE';
      }

      if (categoryFilter && categoryFilter !== 'ALL' && cat !== categoryFilter) {
        return;
      }

      categoryCounts[cat] = (categoryCounts[cat] || 0) + 1;
      typeCounts[ord.orderType] = (typeCounts[ord.orderType] || 0) + 1;

      const dateStr = ord.createdAt.toISOString().split('T')[0];
      if (trendMap[dateStr]) {
        trendMap[dateStr].totalFailures += 1;
        trendMap[dateStr][cat] = (trendMap[dateStr][cat] || 0) + 1;
      }

      categorizedList.push({
        _id: ord._id,
        orderId: ord.orderId,
        orderType: ord.orderType,
        status: ord.status,
        customerReference: ord.customerReference,
        failureCategory: cat,
        errorDetails: ord.executionDetails?.lastError || 'Unspecified execution error',
        createdAt: ord.createdAt,
        user: ord.userId,
        group: ord.groupId,
        amount: ord.amount,
      });
    });

    const totalFailures = categorizedList.length;

    const categoryBreakdown = Object.entries(categoryCounts).map(([catKey, count]) => ({
      categoryKey: catKey,
      count,
      percentage: totalFailures > 0 ? parseFloat(((count / totalFailures) * 100).toFixed(1)) : 0,
    }));

    const orderTypeBreakdown = Object.entries(typeCounts).map(([typeKey, count]) => ({
      orderType: typeKey,
      count,
      percentage: totalFailures > 0 ? parseFloat(((count / totalFailures) * 100).toFixed(1)) : 0,
    }));

    console.log(`📉 [FAILURE ANALYSIS METRICS] Scope: ${user.role} | Range: ${rangeDays} Days | Total Failures Analyzed: ${totalFailures}`);

    return {
      kpis: {
        totalFailures,
        topFailureCategory: categoryBreakdown.sort((a, b) => b.count - a.count)[0]?.categoryKey || 'NONE',
        policyViolationsCount: categoryCounts.POLICY_DUPLICATE_VIOLATION,
        gatewayDeclinesCount: categoryCounts.GATEWAY_DECLINED,
        executionErrorsCount: categoryCounts.GATEWAY_EXECUTION_FAILURE,
        validationErrorsCount: categoryCounts.SCHEMA_VALIDATION_ERROR,
      },
      categoryBreakdown,
      orderTypeBreakdown,
      dailyTrends: Object.values(trendMap),
      recentFailures: categorizedList.slice(0, 50),
    };
  }

  private static async getAdminMetrics(filter: Record<string, any>, rangeDays: number) {
    const [
      orders,
      totalUsers,
      activeUsers,
      disabledUsers,
      pendingApprovalUsers,
      totalGroups,
      recentFailures,
      recentApiLogs,
      recentApiLogsAgg,
    ] = await Promise.all([
      Order.find(filter).select('orderId orderType status amount durationMs createdAt groupId userId executionDetails'),
      User.countDocuments({ deletedAt: null }),
      User.countDocuments({ status: 'ACTIVE', deletedAt: null }),
      User.countDocuments({ status: 'DISABLED', deletedAt: null }),
      User.countDocuments({ status: 'PENDING_APPROVAL', deletedAt: null }),
      Group.countDocuments({ status: 'ACTIVE' }),
      Order.find({ ...filter, status: { $in: ['FAILED', 'DECLINED', 'VIOLATED'] } })
        .populate('userId', 'firstName lastName email')
        .sort({ createdAt: -1 })
        .limit(5),
      ApiLog.find().sort({ createdAt: -1 }).limit(6),
      ApiLog.aggregate([{ $group: { _id: null, avgDuration: { $avg: '$durationMs' } } }]),
    ]);

    const totalOrders = orders.length;
    const successfulOrders = orders.filter(o => o.status === 'SUCCESS').length;
    const failedOrders = orders.filter(o => o.status === 'FAILED').length;
    const pendingOrders = orders.filter(o => o.status === 'PROCESSING' || o.status === 'SUBMITTED').length;
    const violatedOrders = orders.filter(o => o.status === 'VIOLATED' || o.status === 'DECLINED').length;

    const totalAmount = orders.reduce((sum, o) => sum + (o.amount || 0), 0);
    const successRate = totalOrders > 0 ? parseFloat(((successfulOrders / totalOrders) * 100).toFixed(1)) : 0;
    const avgLatencyMs = recentApiLogsAgg && recentApiLogsAgg.length > 0 ? Math.round(recentApiLogsAgg[0].avgDuration) : 118;

    console.log(`📊 [ANALYTICS DASHBOARD FETCHED FROM MONGODB] Scope: ADMIN | Range: ${rangeDays} Days | Total Orders: ${totalOrders} | AvgLatency: ${avgLatencyMs}ms`);

    // Aggregate Volume Trends by Date
    const trendMap: Record<string, { date: string; success: number; failed: number; total: number; amount: number }> = {};
    for (let i = rangeDays - 1; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const dateStr = d.toISOString().split('T')[0];
      trendMap[dateStr] = { date: dateStr, success: 0, failed: 0, total: 0, amount: 0 };
    }

    orders.forEach(ord => {
      const dateStr = ord.createdAt.toISOString().split('T')[0];
      if (trendMap[dateStr]) {
        trendMap[dateStr].total += 1;
        trendMap[dateStr].amount += ord.amount || 0;
        if (ord.status === 'SUCCESS') trendMap[dateStr].success += 1;
        if (ord.status === 'FAILED' || ord.status === 'DECLINED' || ord.status === 'VIOLATED') trendMap[dateStr].failed += 1;
      }
    });

    // Breakdown by Order Type
    const typeDistribution: Record<string, number> = {};
    orders.forEach(ord => {
      typeDistribution[ord.orderType] = (typeDistribution[ord.orderType] || 0) + 1;
    });

    return {
      kpis: {
        totalOrders,
        successfulOrders,
        failedOrders,
        pendingOrders,
        violatedOrders,
        successRate,
        avgLatencyMs,
        totalAmount,
        totalUsers,
        activeUsers,
        disabledUsers,
        pendingApprovalUsers,
        totalGroups,
      },
      volumeTrends: Object.values(trendMap),
      typeDistribution: Object.entries(typeDistribution).map(([name, value]) => ({ name, value })),
      recentFailures,
      recentApiLogs,
    };
  }

  private static async getManagerMetrics(groupIds: mongoose.Types.ObjectId[], filter: Record<string, any>, rangeDays: number) {
    const [orders, members, pendingApprovalUsers] = await Promise.all([
      Order.find(filter).populate('userId', 'firstName lastName email'),
      User.find({ groupIds: { $in: groupIds }, deletedAt: null }).select('firstName lastName email status'),
      User.countDocuments({ groupIds: { $in: groupIds }, status: 'PENDING_APPROVAL', deletedAt: null }),
    ]);

    const totalOrders = orders.length;
    const successfulOrders = orders.filter(o => o.status === 'SUCCESS').length;
    const failedOrders = orders.filter(o => o.status === 'FAILED' || o.status === 'DECLINED' || o.status === 'VIOLATED').length;
    const pendingOrders = orders.filter(o => o.status === 'PROCESSING' || o.status === 'SUBMITTED').length;
    const totalAmount = orders.reduce((sum, o) => sum + (o.amount || 0), 0);
    const successRate = totalOrders > 0 ? parseFloat(((successfulOrders / totalOrders) * 100).toFixed(1)) : 0;

    console.log(`📊 [ANALYTICS DASHBOARD FETCHED FROM MONGODB] Scope: MANAGER | Range: ${rangeDays} Days | Group Orders: ${totalOrders} | SuccessRate: ${successRate}%`);

    // Member Performance Matrix
    const memberMatrix: Record<string, { memberName: string; email: string; totalOrders: number; success: number; failed: number }> = {};
    members.forEach(m => {
      memberMatrix[String(m._id)] = {
        memberName: `${m.firstName} ${m.lastName}`,
        email: m.email,
        totalOrders: 0,
        success: 0,
        failed: 0,
      };
    });

    orders.forEach(o => {
      const uId = String((o.userId as any)?._id || o.userId);
      if (memberMatrix[uId]) {
        memberMatrix[uId].totalOrders += 1;
        if (o.status === 'SUCCESS') memberMatrix[uId].success += 1;
        if (o.status === 'FAILED' || o.status === 'DECLINED') memberMatrix[uId].failed += 1;
      }
    });

    return {
      kpis: {
        totalOrders,
        successfulOrders,
        failedOrders,
        pendingOrders,
        successRate,
        totalAmount,
        totalMembers: members.length,
        pendingApprovalUsers,
      },
      memberPerformance: Object.values(memberMatrix),
      recentOrders: orders.slice(0, 5),
    };
  }

  private static async getUserMetrics(userId: mongoose.Types.ObjectId, filter: Record<string, any>, rangeDays: number) {
    const orders = await Order.find(filter).sort({ createdAt: -1 });

    const totalOrders = orders.length;
    const successfulOrders = orders.filter(o => o.status === 'SUCCESS').length;
    const failedOrders = orders.filter(o => o.status === 'FAILED' || o.status === 'DECLINED' || o.status === 'VIOLATED').length;
    const pendingOrders = orders.filter(o => o.status === 'PROCESSING' || o.status === 'SUBMITTED').length;
    const totalAmount = orders.reduce((sum, o) => sum + (o.amount || 0), 0);
    const successRate = totalOrders > 0 ? parseFloat(((successfulOrders / totalOrders) * 100).toFixed(1)) : 0;

    console.log(`📊 [ANALYTICS DASHBOARD FETCHED FROM MONGODB] Scope: USER | Range: ${rangeDays} Days | Personal Orders: ${totalOrders}`);

    return {
      kpis: {
        totalOrders,
        successfulOrders,
        failedOrders,
        pendingOrders,
        successRate,
        totalAmount,
      },
      recentOrders: orders.slice(0, 5),
    };
  }
}
