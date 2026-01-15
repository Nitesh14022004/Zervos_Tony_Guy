import { QueryClient, QueryFunction } from "@tanstack/react-query";
import { supabase } from "./superbase";

async function throwIfResNotOk(res: Response) {
  if (!res.ok) {
    let errorMessage = res.statusText;
    
    // Try to get error message from response body
    try {
      const contentType = res.headers.get("content-type");
      if (contentType && contentType.includes("application/json")) {
        // Clone the response so we don't consume the body
        const json = await res.clone().json();
        errorMessage = json.error || json.message || json.details || errorMessage;
      }
    } catch (e) {
      // If JSON parsing fails, use statusText
    }
    
    throw new Error(`${res.status}: ${errorMessage}`);
  }
}

export async function apiRequest(
  method: string,
  url: string,
  data?: unknown | undefined,
): Promise<Response> {
  // Get Supabase session token
  const { data: { session } } = await supabase.auth.getSession();
  
  const headers: HeadersInit = data ? { "Content-Type": "application/json" } : {};
  
  // Add authorization header if session exists
  if (session?.access_token) {
    headers["Authorization"] = `Bearer ${session.access_token}`;
  } else {
    console.warn(`⚠️ No session token available for ${method} ${url}`);
  }
  
  const res = await fetch(url, {
    method,
    headers,
    body: data ? JSON.stringify(data) : undefined,
    credentials: "include",
  });

  if (!res.ok) {
    console.error(`❌ API request failed: ${method} ${url} - ${res.status} ${res.statusText}`);
    if (res.status === 401) {
      console.error('   Token present:', !!session?.access_token);
      console.error('   User logged in:', !!session?.user);
    }
  }

  await throwIfResNotOk(res);
  return res;
}

type UnauthorizedBehavior = "returnNull" | "throw";
export const getQueryFn: <T>(options: {
  on401: UnauthorizedBehavior;
}) => QueryFunction<T> =
  ({ on401: unauthorizedBehavior }) =>
  async ({ queryKey }) => {
    // Get Supabase session token
    const { data: { session } } = await supabase.auth.getSession();
    
    const headers: HeadersInit = {};
    
    // Add authorization header if session exists
    if (session?.access_token) {
      headers["Authorization"] = `Bearer ${session.access_token}`;
    }
    
    const headers_with_cache: HeadersInit = {
      ...headers,
      'Cache-Control': 'no-cache, no-store, must-revalidate',
      'Pragma': 'no-cache',
    };
    
    const res = await fetch(queryKey.join("/") as string, {
      credentials: "include",
      headers: headers_with_cache,
    });

    if (unauthorizedBehavior === "returnNull" && res.status === 401) {
      return null;
    }

    await throwIfResNotOk(res);
    return await res.json();
  };

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      queryFn: getQueryFn({ on401: "throw" }),
      refetchInterval: false,
      refetchOnWindowFocus: true, // Enable refetch on window focus for better UX
      staleTime: 30 * 1000, // 30 seconds - reduced from 5 minutes for more frequent updates
      retry: false,
    },
    mutations: {
      retry: false,
    },
  },
});
