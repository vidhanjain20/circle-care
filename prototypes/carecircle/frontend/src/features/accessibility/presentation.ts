import type { AccessibilitySettings, DeviceAccessibility } from '../../../../shared/accessibility'
import type { Role } from '../../../../shared/domain'

export function accessibilityAttributes(role: Role, settings: AccessibilitySettings) {
  return {
    'data-role':role,'data-text':settings.text,'data-contrast':String(settings.contrast),
    'data-motion':String(settings.motion),'data-buttons':settings.buttons,'data-spacing':settings.spacing,
    'data-simple':String(settings.simple),'data-visual-alerts':String(settings.visualAlerts),
  }
}

export function getDeviceAccessibility(): DeviceAccessibility {
  return {
    speech:'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window,
    recording:window.isSecureContext && typeof navigator.mediaDevices?.getUserMedia === 'function' && typeof MediaRecorder !== 'undefined',
    vibration:typeof navigator.vibrate === 'function',
    reducedMotion:window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  }
}
