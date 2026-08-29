import axios from 'axios';
import { prisma } from '../db';

// Cache to prevent duplicate rate limit notifications per sender per hour window
const alertCache = new Map<string, number>();

export class SlackService {
  /**
   * Reusable method to send a generic message to a user's connected Slack workspace.
   */
  static async sendMessage(userId: string, message: string): Promise<boolean> {
    try {
      const slackConn = await prisma.slackConnection.findUnique({
        where: { userId },
      });

      if (!slackConn) {
        console.log(`[Slack] No Slack connection found for user ${userId}. Skipping.`);
        return false;
      }

      if (slackConn.webhookUrl) {
        await axios.post(slackConn.webhookUrl, { text: message });
        console.log(`[Slack] Message sent via Webhook for user ${userId}`);
        return true;
      }

      if (slackConn.accessToken && slackConn.accessToken.startsWith('xoxb-')) {
        await axios.post(
          'https://slack.com/api/chat.postMessage',
          {
            channel: slackConn.channelName || '#general',
            text: message,
          },
          {
            headers: {
              Authorization: `Bearer ${slackConn.accessToken}`,
              'Content-Type': 'application/json',
            },
          }
        );
        console.log(`[Slack] Message sent via Web API for user ${userId}`);
        return true;
      }

      return false;
    } catch (error) {
      console.error(`[Slack] Failed to send message for user ${userId}:`, error instanceof Error ? error.message : 'Unknown error');
      return false;
    }
  }

  /**
   * Sends a rate limit notification to the user's connected Slack workspace.
   * Enforces DUPLICATE PREVENTION: max 1 alert per (sender + hour window).
   */
  static async sendRateLimitNotification(params: {
    userId: string;
    sender: string;
    limit: number;
    delaySeconds: number;
  }): Promise<boolean> {
    try {
      // 1. Calculate current hour window (e.g. "2026-08-29T10")
      const hourWindow = new Date().toISOString().substring(0, 13);
      const cacheKey = `slack-rate-limit-alert:${params.sender}:${hourWindow}`;

      // 2. Duplicate Check: Skip if an alert was already sent for this sender in this hour window
      const now = Date.now();
      const existingTimestamp = alertCache.get(cacheKey);
      if (existingTimestamp && now - existingTimestamp < 3600 * 1000) {
        console.log(`[Slack] Alert already sent for sender ${params.sender} in window ${hourWindow}. Skipping duplicate notification.`);
        return true;
      }

      // 3. Mark alert key in cache
      alertCache.set(cacheKey, now);

      // Clean up old cache keys older than 2 hours
      for (const [k, ts] of alertCache.entries()) {
        if (now - ts > 2 * 3600 * 1000) alertCache.delete(k);
      }

      // 4. Construct Slack Alert Message
      const messageText = `⚠️ *Rate Limit Alert (ReachInbox)*\n` +
                          `• *Sender:* \`${params.sender}\`\n` +
                          `• *Hourly Limit:* *${params.limit} emails/hour*\n` +
                          `• *Current Window:* \`${hourWindow}:00 - ${hourWindow}:59\`\n` +
                          `• *Action:* The hourly limit was reached. Remaining emails rescheduled to next window.\n` +
                          `• *Status:* Queue integrity active. No duplicate emails sent.`;

      return await this.sendMessage(params.userId, messageText);
    } catch (error) {
      console.error(`[Slack] Failed to send rate limit notification for user ${params.userId}:`, error instanceof Error ? error.message : error);
      return false;
    }
  }
}
export default SlackService;
