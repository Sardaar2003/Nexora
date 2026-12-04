import { Order } from '../models/Order.js';
import { ApiLog } from '../models/ApiLog.js';
import { PluginConfig } from '../models/PluginConfig.js';
import { IUser } from '../models/User.js';
import { orderRegistry } from '../orderTypes/orderPluginRegistry.js';
import { resolvePluginRuntimeConfig } from '../controllers/orderTypeController.js';
import { maskSensitiveObject } from '../utils/masking.js';
import { AppError } from '../utils/errors.js';
import { logger } from '../utils/logger.js';
import { categorizeOrderFailure } from '../utils/failureCategorizer.js';

export function evaluateDuplicateViolation(priorOrders: any[]): any | null {
  for (const priorOrder of priorOrders) {
    if (
      priorOrder.status === 'SUCCESS' ||
      priorOrder.status === 'PROCESSING' ||
      priorOrder.status === 'SUBMITTED'
    ) {
      // Successful or in-flight transaction -> ALWAYS block duplicate execution for this product
      return priorOrder;
    }

    // Ambiguous 502 / Timeout / [Q1IS prior order -> MUST NOT resend!
    if (priorOrder.executionDetails?.doNotResend === true) {
      return priorOrder;
    }

    // For FAILED / DECLINED / VIOLATED prior orders:
    // Inspect server response detail to see if failure was specifically caused by a fixable pre-charge validation error
    const errDetail = [
      priorOrder.executionDetails?.lastError,
      priorOrder.executionDetails?.rawResponse?.errors?.[0]?.detail,
      priorOrder.executionDetails?.rawResponse?.errors?.[0]?.title,
      priorOrder.executionDetails?.rawResponse?.message,
      JSON.stringify(priorOrder.executionDetails?.rawResponse || {}),
    ]
      .filter(Boolean)
      .join(' ')
      .toLowerCase();

    const isRetryableValidationError =
      errDetail.includes('cvv') ||
      errDetail.includes('cvv2') ||
      errDetail.includes('security code') ||
      errDetail.includes('expir') ||
      errDetail.includes('expiry') ||
      errDetail.includes('invalid routing number') ||
      errDetail.includes('email validation failed') ||
      errDetail.includes('is a required field') ||
      errDetail.includes('unknown_field');

    if (!isRetryableValidationError) {
      // Hard decline / non-fixable error -> BLOCK retry as duplicate for this product!
      return priorOrder;
    }
  }

  return null;
}

export class OrderService {
  static async submitOrder(
    user: IUser,
    orderType: string,
    payload: Record<string, any>,
    customerReference: string,
    idempotencyKey?: string
  ) {
    const plugin = orderRegistry.getPlugin(orderType);
    if (!plugin) {
      throw new AppError(`Unsupported or unknown order type: ${orderType}`, 400, 'INVALID_ORDER_TYPE');
    }

    // Load Admin PluginConfig (workflow switch + feature flags + schema rules)
    const savedConfig = await PluginConfig.findOne({ typeId: orderType });
    const runtimeConfig = resolvePluginRuntimeConfig(plugin, savedConfig);

    // 0. Workflow Master Enable/Disable Enforcement
    if (!runtimeConfig.enabled) {
      throw new AppError(
        `Execution workflow "${plugin.name}" is currently disabled by Administrator settings.`,
        403,
        'ORDER_TYPE_DISABLED'
      );
    }

    // 1. Idempotency Key Check
    if (idempotencyKey) {
      const existing = await Order.findOne({ 'executionDetails.idempotencyKey': idempotencyKey });
      if (existing) {
        logger.info(`Idempotency match found for key [${idempotencyKey}]. Returning existing order ${existing.orderId}.`);
        return existing;
      }
    }

    // Auto-populate Level 2 SALESID with canonical logged-in agent name on ACH orders when enabled & blank
    const enrichedPayload = { ...payload };
    if (
      plugin.paymentChannel === 'ACH' &&
      !runtimeConfig.disabledFields.includes('SALESID') &&
      (!enrichedPayload.SALESID || !String(enrichedPayload.SALESID).trim())
    ) {
      const canonicalAgent = `${user.firstName || ''} ${user.lastName || ''}`.trim().slice(0, 30);
      if (canonicalAgent) {
        enrichedPayload.SALESID = canonicalAgent;
      }
    }

    // 2. Validate Payload via Plugin Schema Contract (respecting live Admin feature flags)
    const validation = plugin.validate(enrichedPayload, runtimeConfig);
    if (!validation.valid) {
      throw new AppError(
        'Order validation failed. Please check payload input.',
        422,
        'ORDER_VALIDATION_FAILED',
        validation.errors
      );
    }

    // 3. Transform & Sanitize Payload
    const transformedPayload = plugin.transform(enrichedPayload, runtimeConfig);
    const maskedPayload = maskSensitiveObject(transformedPayload);
    const userGroupId = user.groupIds && user.groupIds.length > 0 ? user.groupIds[0] : undefined;

    // 4. Duplicate Record Violation Check (Toggleable via Admin featureFlags.duplicatePolicyGuard)
    const duplicateGuardEnabled = runtimeConfig.featureFlags.duplicatePolicyGuard !== false;
    const credNum = transformedPayload.CREDNUM ? String(transformedPayload.CREDNUM).trim() : '';
    const acctNum = transformedPayload.ACCTNUM ? String(transformedPayload.ACCTNUM).trim() : '';
    const emailVal = transformedPayload.EMAIL ? String(transformedPayload.EMAIL).toLowerCase().trim() : '';
    const prodId = transformedPayload.PRODID ? String(transformedPayload.PRODID).trim() : '';

    let existingDuplicate = null;
    let duplicateMatchReason = '';

    if (duplicateGuardEnabled && prodId) {
      const orConditions: Record<string, any>[] = [];
      if (credNum) orConditions.push({ 'payload.CREDNUM': credNum });
      if (acctNum) orConditions.push({ 'payload.ACCTNUM': acctNum });
      // Order360 v2.2 also enforces email + promotion uniqueness (HTTP 409)
      if (plugin.paymentChannel === 'ACH' && emailVal) {
        orConditions.push({ 'payload.EMAIL': emailVal });
      }

      if (orConditions.length > 0) {
        const priorOrders = await Order.find({
          orderType,
          'payload.PRODID': prodId,
          $or: orConditions,
        }).sort({ createdAt: -1 });

        existingDuplicate = evaluateDuplicateViolation(priorOrders as any);
        if (existingDuplicate) {
          if (credNum && existingDuplicate.payload?.CREDNUM === credNum) {
            duplicateMatchReason = `Card ****${credNum.slice(-4)}`;
          } else if (acctNum && existingDuplicate.payload?.ACCTNUM === acctNum) {
            duplicateMatchReason = `ACH Account ****${acctNum.slice(-4)}`;
          } else {
            duplicateMatchReason = `Email (${maskedPayload.EMAIL || 'redacted'})`;
          }
        }
      }
    }

    if (existingDuplicate) {
      const doNotResendHint = existingDuplicate.executionDetails?.doNotResend
        ? ' Prior order had an ambiguous gateway outcome (502/timeout) and must not be resent.'
        : '';
      const violationNote = `DUPLICATE_ORDER_VIOLATION: Single-execution policy violation. ${duplicateMatchReason} already has an existing transaction record for Product/Promo [${prodId}] under Order ${existingDuplicate.orderId} (Status: ${existingDuplicate.status}).${doNotResendHint}`;

      console.warn('\n==================================================');
      console.warn('💥 [DUPLICATE ORDER VIOLATION DETECTED]');
      console.warn('Order Type:', orderType);
      console.warn('Matching Order in DB:', existingDuplicate.orderId);
      console.warn('Matching Product/Promo ID:', prodId);
      console.warn('Matching Identifier:', duplicateMatchReason);
      console.warn('==================================================\n');

      const orderId = `ORD-${Math.floor(100000 + Math.random() * 900000)}`;

      const violatedOrder = await Order.create({
        orderId,
        orderType,
        userId: user._id,
        groupId: userGroupId,
        customerReference: customerReference || `REF-${Date.now()}`,
        amount: 0,
        currency: transformedPayload.currency || 'USD',
        status: 'VIOLATED',
        payload: transformedPayload,
        maskedPayload,
        executionDetails: {
          startTime: new Date(),
          endTime: new Date(),
          durationMs: 0,
          attemptCount: 1,
          idempotencyKey,
          httpStatus: 409,
          outcome: 'duplicate',
          doNotResend: true,
          duplicateOrderId: existingDuplicate.executionDetails?.externalReference || existingDuplicate.orderId,
          lastError: violationNote,
          failureCategory: 'POLICY_DUPLICATE_VIOLATION',
        },
        statusHistory: [
          { status: 'SUBMITTED', timestamp: new Date(), note: 'Order submission received.' },
          { status: 'VIOLATED', timestamp: new Date(), note: violationNote },
        ],
      });

      await ApiLog.create({
        requestId: `req-viol-${Math.random().toString(36).substring(2, 10)}`,
        orderId: violatedOrder.orderId,
        userId: user._id,
        serviceName: plugin.name,
        endpoint: `/api/integrations/${orderType.toLowerCase()}`,
        method: 'POST',
        httpStatus: 409,
        durationMs: 0,
        sanitizedRequest: maskedPayload,
        sanitizedResponse: { status: 'VIOLATED', error: violationNote },
        errorDetails: violationNote,
      });

      return violatedOrder;
    }

    // 5. Generate Unique Order ID (e.g. ORD-865014)
    const initialAmount = parseFloat(
      transformedPayload.depositAmount ||
        transformedPayload.allocationAmount ||
        transformedPayload.liquidationAmount ||
        '0'
    );
    const orderId = `ORD-${Math.floor(100000 + Math.random() * 900000)}`;

    const order = await Order.create({
      orderId,
      orderType,
      userId: user._id,
      groupId: userGroupId,
      customerReference: customerReference || `REF-${Date.now()}`,
      amount: initialAmount,
      currency: transformedPayload.currency || 'USD',
      status: 'SUBMITTED',
      payload: transformedPayload,
      maskedPayload,
      executionDetails: {
        startTime: new Date(),
        attemptCount: 1,
        idempotencyKey,
        gatewayEnvironment: runtimeConfig.featureFlags.environment,
      },
      statusHistory: [
        { status: 'SUBMITTED', timestamp: new Date(), note: 'Order received and queued for execution.' },
      ],
    });

    // 6. Execute Order Integration Adapter Service
    const executionResult = await plugin.execute({
      orderId: order.orderId,
      userId: String(user._id),
      groupId: userGroupId ? String(userGroupId) : undefined,
      payload: transformedPayload,
      idempotencyKey,
      attempt: 1,
      runtimeConfig,
    });

    // 7. Store Execution Results & Attributes
    const endTime = new Date();
    const durationMs = executionResult.durationMs;
    const rawRes = executionResult.rawResponse || {};
    const gatewayAttrs = rawRes.data?.attributes || {};
    const metaRequestId = rawRes.meta?.requestId || `req-${Math.random().toString(36).substring(2, 15)}`;
    const resolvedHttpStatus =
      executionResult.httpStatus ??
      (executionResult.success ? 201 : executionResult.status === 'DECLINED' ? 202 : 400);

    if (typeof gatewayAttrs.amount === 'number' && gatewayAttrs.amount > 0) {
      order.amount = gatewayAttrs.amount;
    }

    order.status = executionResult.status;
    order.executionDetails.endTime = endTime;
    order.executionDetails.durationMs = durationMs;
    order.executionDetails.httpStatus = resolvedHttpStatus;
    order.executionDetails.outcome = executionResult.outcome;
    order.executionDetails.doNotResend = Boolean(executionResult.doNotResend);
    order.executionDetails.duplicateOrderId = executionResult.duplicateOrderId;
    order.executionDetails.nextBillDate = executionResult.nextBillDate || gatewayAttrs.nextbill;
    order.executionDetails.gatewayEnvironment = executionResult.gatewayEnvironment || runtimeConfig.featureFlags.environment;
    order.executionDetails.externalReference =
      executionResult.externalReference ||
      String(rawRes.data?.id || gatewayAttrs.orderid || gatewayAttrs.reference || '');
    order.executionDetails.lastError = executionResult.errorDetails;
    order.executionDetails.failureCategory = categorizeOrderFailure(
      executionResult.status,
      executionResult.errorDetails,
      resolvedHttpStatus,
      rawRes?.errors?.[0]?.code || rawRes?.error_code || gatewayAttrs.result
    );
    order.executionDetails.requestId = metaRequestId;
    order.executionDetails.gatewayAttributes = maskSensitiveObject(gatewayAttrs);
    order.executionDetails.rawResponse = maskSensitiveObject(rawRes);

    order.statusHistory.push({
      status: executionResult.status,
      timestamp: endTime,
      note:
        executionResult.errorDetails ||
        `Execution completed [HTTP ${resolvedHttpStatus}] (${gatewayAttrs.result || 'OK'}). ${gatewayAttrs.message || 'Data Accepted'}`,
    });

    await order.save();

    // 8. Write Sanitized API Execution Log
    await ApiLog.create({
      requestId: metaRequestId,
      orderId: order.orderId,
      userId: user._id,
      serviceName: plugin.name,
      endpoint: `/api/integrations/${orderType.toLowerCase()}`,
      method: 'POST',
      httpStatus: resolvedHttpStatus,
      durationMs,
      sanitizedRequest: maskedPayload,
      sanitizedResponse: maskSensitiveObject(rawRes),
      errorDetails: executionResult.errorDetails,
    });

    return order;
  }

  static async deleteOrder(orderId: string, adminId: string) {
    const order = await Order.findOne({ orderId });
    if (!order) throw new AppError('Order not found.', 404, 'NOT_FOUND');

    console.warn('\n==================================================');
    console.warn('💥 [ORDER DELETED FROM DATABASE]');
    console.warn('Deleted Order ID:', order.orderId);
    console.warn('Order Type:', order.orderType);
    console.warn('Customer Reference:', order.customerReference);
    console.warn('Order Status:', order.status);
    console.warn('Deleted By Admin ID:', adminId);
    console.warn('==================================================\n');

    await Order.findOneAndDelete({ orderId });

    return { orderId, message: `Order ${orderId} permanently deleted from database.` };
  }

  static async purgeAllOrders(adminUser: IUser) {
    if (adminUser.role !== 'ADMIN') {
      throw new AppError('Access denied: Only Administrators are authorized to purge all order records.', 403, 'FORBIDDEN');
    }

    const count = await Order.countDocuments({});
    await Order.deleteMany({});

    return { deletedCount: count, message: `Successfully purged ${count} order records from database.` };
  }

  static async exportOrdersCsv(
    user: IUser,
    query: {
      status?: string;
      orderType?: string;
      search?: string;
      groupId?: string;
      userId?: string;
      startDate?: string;
      endDate?: string;
    }
  ): Promise<{ filename: string; csvContent: string }> {
    if (user.role === 'USER') {
      throw new AppError(
        'Access Denied: Only Admin and Manager roles are permitted to download Order History CSV exports.',
        403,
        'FORBIDDEN'
      );
    }

    const filter: Record<string, any> = {};

    if (user.role === 'MANAGER') {
      filter.groupId = { $in: user.groupIds };
    } else if (user.role === 'ADMIN') {
      if (query.groupId) filter.groupId = query.groupId;
      if (query.userId) filter.userId = query.userId;
    }

    if (query.status) filter.status = query.status;
    if (query.orderType) filter.orderType = query.orderType;

    if (query.startDate || query.endDate) {
      filter.createdAt = {};
      if (query.startDate) filter.createdAt.$gte = new Date(query.startDate);
      if (query.endDate) filter.createdAt.$lte = new Date(query.endDate);
    }

    if (query.search) {
      const regex = new RegExp(query.search, 'i');
      filter.$or = [{ orderId: regex }, { customerReference: regex }];
    }

    const orders = await Order.find(filter)
      .populate('userId', 'firstName lastName email')
      .populate('groupId', 'name code')
      .sort({ createdAt: -1 })
      .limit(10000);

    let schemaFields: string[] = [];

    if (query.orderType) {
      const plugin = orderRegistry.getPlugin(query.orderType);
      if (plugin) {
        schemaFields = plugin.formSchema.map((f) => f.name);
      }
    }

    if (schemaFields.length === 0) {
      const fieldSet = new Set<string>();
      orders.forEach((o) => {
        const payloadObj = o.maskedPayload || o.payload || {};
        Object.keys(payloadObj).forEach((k) => fieldSet.add(k));
      });
      schemaFields = Array.from(fieldSet);
    }

    const baseHeaders = ['Order ID', 'Order Type', 'Execution Status', 'Customer Reference', 'Submitted By', 'Created At'];
    const gatewayHeaders = ['Gateway RequestID', 'External Reference', 'Gateway Result', 'Gateway Message', 'Execution Error'];
    const allHeaders = [...baseHeaders, ...schemaFields, ...gatewayHeaders];

    const escapeCsv = (val: any): string => {
      if (val === null || val === undefined) return '""';
      const str = String(val).replace(/"/g, '""');
      return `"${str}"`;
    };

    const rows: string[] = [];
    rows.push(allHeaders.map((h) => escapeCsv(h)).join(','));

    for (const ord of orders) {
      const u = ord.userId as any;
      const submittedBy = u ? `${u.firstName || ''} ${u.lastName || ''} (${u.email || ''})`.trim() : 'System';
      const payloadData = ord.maskedPayload || ord.payload || {};
      const gatewayAttrs = ord.executionDetails?.gatewayAttributes || {};

      const baseValues = [
        ord.orderId,
        ord.orderType,
        ord.status,
        ord.customerReference,
        submittedBy,
        ord.createdAt ? new Date(ord.createdAt).toISOString() : '',
      ];

      const schemaValues = schemaFields.map((fKey) => payloadData[fKey] ?? '');

      const gatewayValues = [
        ord.executionDetails?.requestId || '',
        ord.executionDetails?.externalReference || '',
        gatewayAttrs.result || '',
        gatewayAttrs.message || '',
        ord.executionDetails?.lastError || '',
      ];

      const fullRow = [...baseValues, ...schemaValues, ...gatewayValues];
      rows.push(fullRow.map((v) => escapeCsv(v)).join(','));
    }

    const filename = `NEXORA-${query.orderType || 'ALL_TYPES'}-Export-${new Date().toISOString().slice(0, 10)}.csv`;
    return {
      filename,
      csvContent: rows.join('\n'),
    };
  }

  static async retryOrder(orderId: string, user: IUser) {
    const order = await Order.findOne({ orderId });
    if (!order) throw new AppError('Order not found.', 404, 'NOT_FOUND');

    const plugin = orderRegistry.getPlugin(order.orderType);
    if (!plugin) throw new AppError('Order type plugin not found.', 400, 'INVALID_PLUGIN');

    const savedConfig = await PluginConfig.findOne({ typeId: order.orderType });
    const runtimeConfig = resolvePluginRuntimeConfig(plugin, savedConfig);

    // Order360 v2.2 Page 10 Safety Guard: Never resend ambiguous 502 / Timeout / [Q1IS orders while protection is enabled
    if (order.executionDetails?.doNotResend && runtimeConfig.featureFlags.blockAmbiguousRetry !== false) {
      throw new AppError(
        'Retry blocked: Prior execution returned an ambiguous gateway outcome (502 / Timeout / [Q1IS / Duplicate). Resending may double-bill the customer. Verify with support@order360.io using TRACKINGID and RequestId first.',
        409,
        'RETRY_BLOCKED_AMBIGUOUS'
      );
    }

    order.executionDetails.attemptCount += 1;
    order.status = 'PROCESSING';
    order.statusHistory.push({
      status: 'PROCESSING',
      timestamp: new Date(),
      note: `Retry attempt #${order.executionDetails.attemptCount} initiated by ${user.email}.`,
    });
    await order.save();

    const executionResult = await plugin.execute({
      orderId: order.orderId,
      userId: String(order.userId),
      groupId: order.groupId ? String(order.groupId) : undefined,
      payload: order.payload,
      attempt: order.executionDetails.attemptCount,
      runtimeConfig,
    });

    const rawRes = executionResult.rawResponse || {};
    const gatewayAttrs = rawRes.data?.attributes || {};
    const metaRequestId = rawRes.meta?.requestId || `REQ-RETRY-${Math.floor(100000 + Math.random() * 900000)}`;
    const resolvedHttpStatus =
      executionResult.httpStatus ??
      (executionResult.success ? 201 : executionResult.status === 'DECLINED' ? 202 : 400);

    if (typeof gatewayAttrs.amount === 'number' && gatewayAttrs.amount > 0) {
      order.amount = gatewayAttrs.amount;
    }

    order.status = executionResult.status;
    order.executionDetails.endTime = new Date();
    order.executionDetails.httpStatus = resolvedHttpStatus;
    order.executionDetails.outcome = executionResult.outcome;
    order.executionDetails.doNotResend = Boolean(executionResult.doNotResend);
    order.executionDetails.duplicateOrderId = executionResult.duplicateOrderId;
    order.executionDetails.nextBillDate = executionResult.nextBillDate || gatewayAttrs.nextbill;
    order.executionDetails.lastError = executionResult.errorDetails;
    order.executionDetails.failureCategory = categorizeOrderFailure(
      executionResult.status,
      executionResult.errorDetails,
      resolvedHttpStatus,
      rawRes?.errors?.[0]?.code || rawRes?.error_code || gatewayAttrs.result
    );
    order.executionDetails.requestId = metaRequestId;
    order.executionDetails.gatewayAttributes = maskSensitiveObject(gatewayAttrs);
    order.executionDetails.rawResponse = maskSensitiveObject(rawRes);

    if (executionResult.externalReference) {
      order.executionDetails.externalReference = executionResult.externalReference;
    }

    order.statusHistory.push({
      status: executionResult.status,
      timestamp: new Date(),
      note:
        executionResult.errorDetails ||
        `Retry execution completed [HTTP ${resolvedHttpStatus}] (${gatewayAttrs.result || 'OK'}).`,
    });
    await order.save();

    await ApiLog.create({
      requestId: metaRequestId,
      orderId: order.orderId,
      userId: user._id,
      serviceName: plugin.name,
      endpoint: `/api/integrations/${order.orderType.toLowerCase()}/retry`,
      method: 'POST',
      httpStatus: resolvedHttpStatus,
      durationMs: executionResult.durationMs,
      sanitizedRequest: order.maskedPayload,
      sanitizedResponse: maskSensitiveObject(rawRes),
      errorDetails: executionResult.errorDetails,
    });

    return order;
  }

  static async listOrders(
    user: IUser,
    query: {
      status?: string;
      orderType?: string;
      search?: string;
      groupId?: string;
      userId?: string;
      startDate?: string;
      endDate?: string;
      page?: number;
      limit?: number;
    }
  ) {
    const page = Math.max(1, query.page || 1);
    const limit = Math.min(100, Math.max(1, query.limit || 10));
    const skip = (page - 1) * limit;

    const filter: Record<string, any> = {};

    if (user.role === 'USER') {
      filter.userId = user._id;
    } else if (user.role === 'MANAGER') {
      filter.groupId = { $in: user.groupIds };
    } else if (user.role === 'ADMIN') {
      if (query.groupId) filter.groupId = query.groupId;
      if (query.userId) filter.userId = query.userId;
    }

    if (query.status) filter.status = query.status;
    if (query.orderType) filter.orderType = query.orderType;

    if (query.startDate || query.endDate) {
      filter.createdAt = {};
      if (query.startDate) filter.createdAt.$gte = new Date(query.startDate);
      if (query.endDate) filter.createdAt.$lte = new Date(query.endDate);
    }

    if (query.search) {
      const regex = new RegExp(query.search, 'i');
      filter.$or = [{ orderId: regex }, { customerReference: regex }];
    }

    const [orders, total] = await Promise.all([
      Order.find(filter)
        .populate('userId', 'firstName lastName email')
        .populate('groupId', 'name code')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit),
      Order.countDocuments(filter),
    ]);

    const maskedOrders = orders.map((ord) => {
      const obj = ord.toObject();
      obj.payload = ord.maskedPayload;
      return obj;
    });

    return {
      orders: maskedOrders,
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  static async getOrderDetails(orderId: string, user: IUser) {
    const order = await Order.findOne({ orderId })
      .populate('userId', 'firstName lastName email role')
      .populate('groupId', 'name code');

    if (!order) throw new AppError('Order not found.', 404, 'NOT_FOUND');

    if (user.role === 'USER' && String(order.userId._id) !== String(user._id)) {
      throw new AppError('Access denied to this order.', 403, 'FORBIDDEN');
    }

    if (user.role === 'MANAGER') {
      const isMember = user.groupIds.some((gId) => String(gId) === String(order.groupId?._id || order.groupId));
      if (!isMember) {
        throw new AppError('Access denied to orders outside assigned manager group.', 403, 'FORBIDDEN');
      }
    }

    const obj = order.toObject();
    obj.payload = order.maskedPayload;
    return obj;
  }

  static async getUnmaskedPayload(orderId: string, user: IUser) {
    if (user.role !== 'ADMIN') {
      throw new AppError('Privileged access required to view original unmasked payload.', 403, 'FORBIDDEN');
    }

    const order = await Order.findOne({ orderId });
    if (!order) throw new AppError('Order not found.', 404, 'NOT_FOUND');

    return {
      orderId: order.orderId,
      unmaskedPayload: order.payload,
    };
  }
}
