import { Response } from 'express';
import { AuthRequest } from '../middleware/auth.js';
import { verifyEmail, getAccountCredits } from '../services/neverbounceService.js';
import { logger } from '../utils/logger.js';
import { ApiLog } from '../models/ApiLog.js';

export async function verifyEmailHandler(req: AuthRequest, res: Response) {
  const startTime = Date.now();
  const requestId = `REQ-NB-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
  const { email } = req.body;

  logger.info(`[NEVERBOUNCE GATEWAY] 🔍 Request Received [${requestId}] - Target: ${email || 'EMPTY'}`);

  console.log(`\n================================================================================`);
  console.log(`[NEVERBOUNCE GATEWAY API] 🔍 Real-Time Verification Triggered [${requestId}]`);
  console.log(`--------------------------------------------------------------------------------`);
  console.log(`• Target Email : ${email}`);
  console.log(`• Caller IP    : ${req.ip || req.socket.remoteAddress || '127.0.0.1'}`);
  console.log(`• User Agent   : ${req.headers['user-agent'] || 'Browser Client'}`);
  console.log(`================================================================================\n`);

  try {
    if (!email || typeof email !== 'string') {
      const durationMs = Date.now() - startTime;

      console.log(`[NEVERBOUNCE GATEWAY] ❌ Rejected: Email string is empty or invalid format.\n`);

      // Record ApiLog entry in MongoDB
      await ApiLog.create({
        requestId,
        userId: req.user?._id,
        serviceName: 'NeverBounce Email Validation',
        endpoint: '/api/neverbounce/verify',
        method: 'POST',
        httpStatus: 400,
        durationMs,
        sanitizedRequest: { email },
        sanitizedResponse: { success: false, error: 'Email parameter required' },
        errorDetails: 'Invalid email input',
      }).catch((e) => console.error('Failed to save ApiLog:', e));

      return res.status(400).json({
        success: false,
        error: { code: 'INVALID_INPUT', message: 'An email string parameter is required.' },
      });
    }

    const verificationResult = await verifyEmail(email);
    const durationMs = Date.now() - startTime;

    console.log(`================================================================================`);
    console.log(`[NEVERBOUNCE GATEWAY API] ✅ Verification Complete [${requestId}]`);
    console.log(`--------------------------------------------------------------------------------`);
    console.log(`• Email Address  : ${verificationResult.email}`);
    console.log(`• Status Result  : ${verificationResult.result.toUpperCase()} (isValid = ${verificationResult.isValid})`);
    console.log(`• Execution Mode : ${verificationResult.isMocked ? 'Sandbox / Dev Mode' : 'Live NeverBounce API v4'}`);
    console.log(`• Flags Detected : ${verificationResult.flags.join(', ') || 'none'}`);
    console.log(`• Execution Time : ${durationMs} ms`);
    console.log(`================================================================================\n`);

    logger.info(`[NEVERBOUNCE GATEWAY] ✅ Result: ${verificationResult.result} | isValid=${verificationResult.isValid} | time=${durationMs}ms`);

    // Persist API Audit log in MongoDB
    await ApiLog.create({
      requestId,
      userId: req.user?._id,
      serviceName: 'NeverBounce Email Validation',
      endpoint: '/api/neverbounce/verify',
      method: 'POST',
      httpStatus: 200,
      durationMs,
      sanitizedRequest: { email },
      sanitizedResponse: {
        result: verificationResult.result,
        isValid: verificationResult.isValid,
        flags: verificationResult.flags,
        suggestedCorrection: verificationResult.suggestedCorrection,
        isMocked: verificationResult.isMocked,
      },
    }).catch((e) => console.error('Failed to save ApiLog:', e));

    return res.status(200).json({
      success: true,
      data: verificationResult,
    });
  } catch (error: any) {
    const durationMs = Date.now() - startTime;

    console.error(`[NEVERBOUNCE GATEWAY] 💥 Exception Error [${requestId}]:`, error?.message || error);
    logger.error(`[NEVERBOUNCE GATEWAY] Error verifying email: ${error?.message || error}`);

    await ApiLog.create({
      requestId,
      userId: req.user?._id,
      serviceName: 'NeverBounce Email Validation',
      endpoint: '/api/neverbounce/verify',
      method: 'POST',
      httpStatus: 500,
      durationMs,
      sanitizedRequest: { email },
      sanitizedResponse: { success: false },
      errorDetails: error?.message || 'Server error',
    }).catch((e) => console.error('Failed to save ApiLog:', e));

    return res.status(500).json({
      success: false,
      error: { code: 'VERIFICATION_ERROR', message: error?.message || 'Failed to verify email' },
    });
  }
}

export async function getCreditsHandler(req: AuthRequest, res: Response) {
  const startTime = Date.now();
  const requestId = `REQ-NBCRED-${Date.now()}`;

  console.log(`[NEVERBOUNCE GATEWAY] 💳 Account Credits Info Query [${requestId}] by Admin (${req.user?.email || 'Admin'})`);

  try {
    const creditsInfo = await getAccountCredits();
    const durationMs = Date.now() - startTime;

    console.log(`[NEVERBOUNCE GATEWAY] 💳 Remaining Credits: ${creditsInfo.totalCreditsRemaining} (Paid: ${creditsInfo.paidCreditsRemaining}, Free: ${creditsInfo.freeCreditsRemaining}) [Time: ${durationMs}ms]\n`);

    return res.status(200).json({
      success: true,
      data: creditsInfo,
    });
  } catch (error: any) {
    console.error('Error in getCreditsHandler:', error);
    return res.status(500).json({
      success: false,
      error: { code: 'CREDITS_ERROR', message: error?.message || 'Failed to retrieve NeverBounce credits' },
    });
  }
}
