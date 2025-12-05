export type SecurityRuleContext = {
  path: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  requestResourceData?: any;
};

export class FirestorePermissionError extends Error {
  constructor(public context: SecurityRuleContext) {
    const message = `Firestore Permission Denied: Cannot ${context.operation} at path "${context.path}".`;
    super(message);
    this.name = 'FirestorePermissionError';
  }

  toString() {
    return JSON.stringify(
      {
        message: this.message,
        context: this.context,
      },
      null,
      2
    );
  }
}
