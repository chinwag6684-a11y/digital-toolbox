const ORDER_TOKEN_PREFIX = 'digitalbox:order-access:'

function storageKey(orderCode: string): string {
  return `${ORDER_TOKEN_PREFIX}${orderCode.trim().toUpperCase()}`
}

export function saveOrderAccessToken(orderCode: string, token: string): void {
  if (typeof sessionStorage === 'undefined' || !orderCode || !token) return
  sessionStorage.setItem(storageKey(orderCode), token)
}

export function readOrderAccessToken(orderCode: string): string | null {
  if (typeof sessionStorage === 'undefined' || !orderCode) return null
  return sessionStorage.getItem(storageKey(orderCode))
}

export function clearOrderAccessToken(orderCode: string): void {
  if (typeof sessionStorage === 'undefined' || !orderCode) return
  sessionStorage.removeItem(storageKey(orderCode))
}
