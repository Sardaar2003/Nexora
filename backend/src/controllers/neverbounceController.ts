import { Response } from 'express';
import { AuthRequest } from '../middleware/auth.js';
import { verifyEmail, getAccountCredits } from '../services/neverbounceService.js';

export async function verifyEmailHandler(req: AuthRequest, res: Response) {
  try {
    const { email } = req.body;

    if (!email || typeof email !== 'string') {
      return res.status(400).json({
        success: false,
        error: { code: 'INVALID_INPUT', message: 'An email string parameter is required.' },
      });
    }

    const verificationResult = await verifyEmail(email);

    return res.status(200).json({
      success: true,
      data: verificationResult,
    });
  } catch (error: any) {
    console.error('Error in verifyEmailHandler:', error);
    return res.status(500).json({
      success: false,
      error: { code: 'VERIFICATION_ERROR', message: error?.message || 'Failed to verify email' },
    });
  }
}

export async function getCreditsHandler(req: AuthRequest, res: Response) {
  try {
    const creditsInfo = await getAccountCredits();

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
