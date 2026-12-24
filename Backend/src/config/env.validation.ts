import Joi from 'joi';
export const envValidationSchema = Joi.object({
  NODE_ENV: Joi.string()
    .valid('development', 'test', 'production')
    .default('development'),
  PORT: Joi.number().port().default(3000),
  API_PREFIX: Joi.string().default('api'),
  DB_HOST: Joi.string().required(),
  DB_PORT: Joi.number().port().default(5432),
  DB_USERNAME: Joi.string().required(),
  DB_PASSWORD: Joi.string().allow('').required(),
  DB_NAME: Joi.string().required(),
  DB_SSL: Joi.boolean().truthy('true').falsy('false').default(false),
  JWT_ACCESS_SECRET: Joi.string().min(16).required(),
  JWT_ACCESS_EXPIRES_IN: Joi.string().default('15m'),
  JWT_REFRESH_SECRET: Joi.string().min(16).required(),
  JWT_REFRESH_EXPIRES_IN: Joi.string().default('7d'),
  JWT_MFA_SECRET: Joi.string().min(32).required(),
  JWT_MFA_EXPIRES_IN: Joi.string().default('10m'),
  EMAIL_HOST: Joi.string().required(),
  EMAIL_PORT: Joi.number().port().default(587),
  EMAIL_SECURE: Joi.boolean().truthy('true').falsy('false').default(false),
  EMAIL_USER: Joi.string().required(),
  EMAIL_PASSWORD: Joi.string().allow('').required(),
  EMAIL_FROM: Joi.string().required(),
  EMAIL_CONNECTION_TIMEOUT_MS: Joi.number().integer().min(1000).default(7000),
  EMAIL_GREETING_TIMEOUT_MS: Joi.number().integer().min(1000).default(7000),
  EMAIL_SOCKET_TIMEOUT_MS: Joi.number().integer().min(1000).default(15000),
  EMAIL_MAX_CONNECTIONS: Joi.number().integer().min(1).max(10).default(3),
  EMAIL_MAX_MESSAGES: Joi.number().integer().min(1).default(100),
  EMAIL_SMTP_DEBUG: Joi.boolean().truthy('true').falsy('false').default(false),
  EMAIL_DEV_LOG_ON_FAILURE: Joi.boolean()
    .truthy('true')
    .falsy('false')
    .default(false),
  HTTP_REQUEST_LOGGING: Joi.boolean()
    .truthy('true')
    .falsy('false')
    .default(true),
  AUTH_LOG_OTP_IN_DEVELOPMENT: Joi.boolean()
    .truthy('true')
    .falsy('false')
    .default(false),
  MFA_OTP_EXPIRES_IN_MINUTES: Joi.number().integer().positive().default(10),
  MFA_OTP_MAX_ATTEMPTS: Joi.number().integer().positive().default(5),
  MFA_RESEND_COOLDOWN_SECONDS: Joi.number().integer().positive().default(60),
  PASSWORD_RESET_EXPIRES_IN_MINUTES: Joi.number()
    .integer()
    .positive()
    .default(15),
  ACCOUNT_ACTIVATION_EXPIRES_IN_HOURS: Joi.number()
    .integer()
    .positive()
    .default(24),
  LOGIN_MAX_ATTEMPTS: Joi.number().integer().positive().default(5),
  LOGIN_LOCK_MINUTES: Joi.number().integer().positive().default(15),
  FRONTEND_URL: Joi.string().uri().required(),
  CORS_ORIGINS: Joi.string().default('http://localhost:5173'),
  SUBSCRIPTION_PROOF_DIR: Joi.string().default('uploads/subscription-proofs'),
  PRODUCT_IMAGE_DIR: Joi.string().default('uploads/product-images'),
  PLATFORM_BANK_NAME: Joi.string().empty('').optional(),
  PLATFORM_BANK_ACCOUNT_NAME: Joi.string().empty('').optional(),
  PLATFORM_BANK_ACCOUNT_NUMBER: Joi.string().empty('').optional(),
  PLATFORM_BANK_BRANCH: Joi.string().empty('').optional(),
  PLATFORM_BANK_CURRENCY: Joi.string().length(3).default('TZS'),
  PLATFORM_BANK_INSTRUCTIONS: Joi.string().empty('').optional(),
});
