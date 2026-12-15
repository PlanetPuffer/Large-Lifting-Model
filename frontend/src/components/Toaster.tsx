import { Toast, ToastClose, ToastDescription, ToastProvider, ToastTitle, ToastViewport } from "@/components/ui/toast";
import { dismissToast, useToasts } from "@/lib/toast";

export function Toaster() {
  const toasts = useToasts();
  return (
    <ToastProvider duration={5000}>
      {toasts.map((item) => (
        <Toast key={item.id} tone={item.tone} onOpenChange={(open) => !open && dismissToast(item.id)}>
          <ToastTitle>{item.title}</ToastTitle>
          {item.description && <ToastDescription>{item.description}</ToastDescription>}
          <ToastClose />
        </Toast>
      ))}
      <ToastViewport />
    </ToastProvider>
  );
}
