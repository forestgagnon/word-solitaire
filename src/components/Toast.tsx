import { useEffect } from 'preact/hooks';

export interface ToastProps {
  id: number;
  text: string;
  onDone(): void;
}

/** One message at a time; hides itself after 3 seconds. */
export function Toast({ id, text, onDone }: ToastProps) {
  useEffect(() => {
    const t = setTimeout(onDone, 3000);
    return () => clearTimeout(t);
  }, [id]);
  return (
    <div class="toast" role="status">
      {text}
    </div>
  );
}
