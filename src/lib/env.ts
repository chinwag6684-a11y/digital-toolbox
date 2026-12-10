interface EnvConfig {
  VITE_API_BASE_URL: string
  VITE_APP_NAME: string
  VITE_APP_VERSION: string
}

const REQUIRED_VITE_VARS = ['VITE_API_BASE_URL'] as const
const OPTIONAL_VITE_VARS = ['VITE_APP_NAME', 'VITE_APP_VERSION'] as const

function getEnvVar(key: string): string | undefined {
  return import.meta.env[key]
}

function validateUrl(url: string): boolean {
  try {
    const parsed = new URL(url)
    return parsed.protocol === 'http:' || parsed.protocol === 'https:'
  } catch {
    return false
  }
}

export function validateEnvironment(): {
  isValid: boolean
  errors: string[]
  warnings: string[]
  config: Partial<EnvConfig>
} {
  const errors: string[] = []
  const warnings: string[] = []
  const config: Partial<EnvConfig> = {}

  for (const key of REQUIRED_VITE_VARS) {
    const value = getEnvVar(key)
    if (!value) {
      if (import.meta.env.PROD) {
        errors.push(`${key} is required but not set`)
      } else {
        warnings.push(`${key} not set — MSW mock will be used in development`)
      }
    } else if (key === 'VITE_API_BASE_URL' && !validateUrl(value)) {
      errors.push(`${key} must be a valid HTTP/HTTPS URL (got: ${value})`)
    } else {
      config[key as keyof EnvConfig] = value
    }
  }

  for (const key of OPTIONAL_VITE_VARS) {
    const value = getEnvVar(key)
    if (value) {
      config[key as keyof EnvConfig] = value
    } else {
      warnings.push(`${key} is not set, using default`)
    }
  }

  return {
    isValid: errors.length === 0,
    errors,
    warnings,
    config,
  }
}

export function logEnvironmentStatus(): void {
  const { isValid, errors, warnings, config } = validateEnvironment()

  if (import.meta.env.DEV) {
    console.group('🔧 Environment Validation')
    console.log('Mode:', import.meta.env.MODE)
    console.log('Valid:', isValid ? '✅' : '❌')

    if (Object.keys(config).length > 0) {
      console.table(config)
    }

    if (warnings.length > 0) {
      console.warn('Warnings:', warnings)
    }

    if (errors.length > 0) {
      console.error('Errors:', errors)
    }

    console.groupEnd()
  }

  if (!isValid && import.meta.env.PROD) {
    throw new Error(`Environment validation failed: ${errors.join(', ')}`)
  }
}

export function getApiBaseUrl(): string | undefined {
  return import.meta.env.VITE_API_BASE_URL
}

export function isUsingMockApi(): boolean {
  return import.meta.env.DEV && !import.meta.env.VITE_API_BASE_URL
}

export const env = {
  validate: validateEnvironment,
  log: logEnvironmentStatus,
  getApiBaseUrl,
  isUsingMockApi,
}