import { Response, NextFunction } from 'express';
import { AuthRequest } from '../middleware/auth.js';
import { OrderService } from '../services/orderService.js';
import { orderRegistry } from '../orderTypes/orderPluginRegistry.js';
import { logAuditEvent } from '../middleware/auditLogger.js';

export class OrderController {
  static async listOrderTypes(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const types = orderRegistry.listPlugins();
      return res.status(200).json({
        success: true,
        data: types,
      });
    } catch (error) {
      next(error);
    }
  }

  static async submitOrder(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const { orderType, payload, customerReference } = req.body;
      const idempotencyKey = (req.headers['idempotency-key'] as string) || req.body.idempotencyKey;

      const order = await OrderService.submitOrder(
        req.user!,
        orderType,
        payload,
        customerReference,
        idempotencyKey
      );

      await logAuditEvent(
        req,
        'ORDER_SUBMITTED',
        'Order',
        order.orderId,
        order.status === 'FAILED' ? 'FAILURE' : 'SUCCESS',
        { orderType, amount: order.amount, status: order.status }
      );

      return res.status(201).json({
        success: true,
        data: order,
      });
    } catch (error) {
      next(error);
    }
  }

  static async retryOrder(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const { id } = req.params;
      const order = await OrderService.retryOrder(id, req.user!);

      await logAuditEvent(req, 'ORDER_RETRIED', 'Order', id, 'SUCCESS', { newStatus: order.status });

      return res.status(200).json({
        success: true,
        data: order,
      });
    } catch (error) {
      next(error);
    }
  }

  static async deleteOrder(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const { id } = req.params;
      const result = await OrderService.deleteOrder(id, String(req.user!._id));

      await logAuditEvent(req, 'ORDER_DELETED', 'Order', id, 'SUCCESS');

      return res.status(200).json({
        success: true,
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }

  static async purgeAllOrders(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const result = await OrderService.purgeAllOrders(req.user!);

      await logAuditEvent(req, 'ALL_ORDERS_PURGED', 'Order', 'ALL', 'SUCCESS', { deletedCount: result.deletedCount });

      return res.status(200).json({
        success: true,
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }

  static async listOrders(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const { status, orderType, search, groupId, userId, startDate, endDate, page, limit } = req.query;
      const result = await OrderService.listOrders(req.user!, {
        status: status as string,
        orderType: orderType as string,
        search: search as string,
        groupId: groupId as string,
        userId: userId as string,
        startDate: startDate as string,
        endDate: endDate as string,
        page: page ? parseInt(page as string, 10) : undefined,
        limit: limit ? parseInt(limit as string, 10) : undefined,
      });

      return res.status(200).json({
        success: true,
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }

  static async exportOrdersCsv(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const { status, orderType, search, groupId, userId, startDate, endDate } = req.query;
      const { filename, csvContent } = await OrderService.exportOrdersCsv(req.user!, {
        status: status as string,
        orderType: orderType as string,
        search: search as string,
        groupId: groupId as string,
        userId: userId as string,
        startDate: startDate as string,
        endDate: endDate as string,
      });

      await logAuditEvent(req, 'EXPORT_ORDERS_CSV', 'Order', 'CSV', 'SUCCESS', { orderType, count: csvContent.split('\n').length - 1 });

      res.setHeader('Content-Type', 'text/csv');
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      return res.status(200).send(csvContent);
    } catch (error) {
      next(error);
    }
  }

  static async getOrderDetails(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const { id } = req.params;
      const order = await OrderService.getOrderDetails(id, req.user!);
      return res.status(200).json({
        success: true,
        data: order,
      });
    } catch (error) {
      next(error);
    }
  }

  static async viewUnmaskedPayload(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const { id } = req.params;
      const result = await OrderService.getUnmaskedPayload(id, req.user!);

      // MANDATORY SECURITY REQUIREMENT: Audit Log Unmasked Access!
      await logAuditEvent(
        req,
        'SENSITIVE_DATA_UNMASKED',
        'Order',
        id,
        'SUCCESS',
        { reason: 'Admin requested privileged unmasked sensitive payload view.' }
      );

      return res.status(200).json({
        success: true,
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }
}
