export interface OrderFulfillmentPort {
  runAfterFulfill(orderId: number): Promise<void>;
}
