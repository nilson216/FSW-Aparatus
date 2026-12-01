import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export const APP_TIME_ZONE = "America/Sao_Paulo"

const APP_UTC_OFFSET = "-03:00"

export function getDateInAppTimeZone(day: string, time = "00:00") {
  return new Date(`${day}T${time}:00${APP_UTC_OFFSET}`)
}
