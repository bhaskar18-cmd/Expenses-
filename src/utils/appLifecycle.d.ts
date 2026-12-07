export function subscribeAppLifecycle(callbacks?: {
  onBackground?: () => void;
  onForeground?: () => void;
}): Promise<() => void>;

export function subscribeAppBackground(onBackground: () => void): Promise<() => void>;
