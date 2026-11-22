// Demo stub: swap for a real mailer.
export const mailer = {
  async send(userId: string, message: string) {
    console.log(`[email to ${userId}] ${message}`);
  },
};
