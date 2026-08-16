import { Request, Response, NextFunction } from 'express';
import { AuthRequest } from '../middleware/auth.js';
import { GroupService } from '../services/groupService.js';
import { Group } from '../models/Group.js';
import { logAuditEvent } from '../middleware/auditLogger.js';

export class GroupController {
  static async listPublicGroups(req: Request, res: Response, next: NextFunction) {
    try {
      const groups = await Group.find({ status: 'ACTIVE' }).select('name code _id');
      return res.status(200).json({
        success: true,
        data: groups,
      });
    } catch (error) {
      next(error);
    }
  }

  static async listGroups(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const groups = await GroupService.listGroups();
      return res.status(200).json({
        success: true,
        data: groups,
      });
    } catch (error) {
      next(error);
    }
  }

  static async createGroup(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const group = await GroupService.createGroup(req.body);
      await logAuditEvent(req, 'GROUP_CREATED', 'Group', String(group._id), 'SUCCESS', { name: group.name, code: group.code });

      return res.status(201).json({
        success: true,
        data: group,
      });
    } catch (error) {
      next(error);
    }
  }

  static async assignManager(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const { id } = req.params;
      const { managerId } = req.body;
      const group = await GroupService.assignManager(id, managerId);

      await logAuditEvent(req, 'GROUP_MANAGER_ASSIGNED', 'Group', id, 'SUCCESS', { managerId });

      return res.status(200).json({
        success: true,
        data: group,
      });
    } catch (error) {
      next(error);
    }
  }

  static async addMember(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const { id } = req.params;
      const { userId } = req.body;
      const group = await GroupService.addMember(id, userId);

      await logAuditEvent(req, 'GROUP_MEMBER_ADDED', 'Group', id, 'SUCCESS', { userId });

      return res.status(200).json({
        success: true,
        data: group,
      });
    } catch (error) {
      next(error);
    }
  }

  static async removeMember(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const { id } = req.params;
      const { userId } = req.body;
      const group = await GroupService.removeMember(id, userId);

      await logAuditEvent(req, 'GROUP_MEMBER_REMOVED', 'Group', id, 'SUCCESS', { userId });

      return res.status(200).json({
        success: true,
        data: group,
      });
    } catch (error) {
      next(error);
    }
  }

  static async deleteGroup(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const { id } = req.params;
      const cascadeUsers = req.body.cascadeUsers === true || req.query.cascadeUsers === 'true';

      const result = await GroupService.deleteGroup(id, cascadeUsers);
      await logAuditEvent(req, 'GROUP_DELETED', 'Group', id, 'SUCCESS', { cascadeUsers });

      return res.status(200).json({
        success: true,
        message: 'Group deleted successfully.',
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }
}
