import { Injectable } from '@nestjs/common';
import { Notifier } from '../domain/notifier.js';

@Injectable()
export class EmailNotifier extends Notifier {
  // Demo stub: swap for a real mailer.
  async send(userId: string, message: string) {
    console.log(`[email to ${userId}] ${message}`);
  }
}
