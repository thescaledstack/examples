// Port for side effects (email, push, ...).
export abstract class Notifier {
  abstract send(userId: string, message: string): Promise<void>;
}
