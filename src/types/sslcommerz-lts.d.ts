declare module "sslcommerz-lts" {
  interface SSLCommerzInitData {
    total_amount: number;
    currency: string;
    tran_id: string;
    success_url: string;
    fail_url: string;
    cancel_url: string;
    ipn_url: string;
    shipping_method: string;
    product_name: string;
    product_category: string;
    product_profile: string;
    cus_name: string;
    cus_email: string;
    cus_add1: string;
    cus_city: string;
    cus_postcode: string;
    cus_country: string;
    cus_phone: string;
    ship_name: string;
    ship_add1: string;
    ship_city: string;
    ship_postcode: string;
    ship_country: string;
    value_a?: string;
  }

  interface SSLCommerzInitResponse {
    status: string;
    failedreason?: string;
    sessionkey?: string;
    GatewayPageURL?: string;
  }

  interface SSLCommerzValidateData {
    val_id: string;
  }

  interface SSLCommerzValidationResponse {
    status: string; // "VALID" | "VALIDATED" | "INVALID_TRANSACTION" | ...
    tran_id: string;
    val_id: string;
    amount: string;
    currency_amount: string;
    currency_type: string;
    store_amount: string;
    bank_tran_id: string;
    card_type?: string;
    tran_date: string;
  }

  export default class SSLCommerzPayment {
    constructor(store_id: string, store_passwd: string, is_live: boolean);
    init(data: SSLCommerzInitData): Promise<SSLCommerzInitResponse>;
    validate(data: SSLCommerzValidateData): Promise<SSLCommerzValidationResponse>;
  }
}
