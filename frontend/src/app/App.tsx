import { QueryClientProvider } from "@tanstack/react-query";
import { useState } from "react";
import { RouterProvider } from "react-router-dom";
import { Toaster } from "@/components/Toaster";
import { AuthProvider } from "@/lib/auth";
import { createQueryClient } from "@/lib/queryClient";
import { preview } from "@/lib/runtime";
import { PreviewBanner } from "@/preview/PreviewBanner";
import { createRouter } from "./router";

export function App() {
  const [queryClient] = useState(createQueryClient);
  const [router] = useState(createRouter);
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        {preview && <PreviewBanner />}
        <RouterProvider router={router} />
        <Toaster />
      </AuthProvider>
    </QueryClientProvider>
  );
}
