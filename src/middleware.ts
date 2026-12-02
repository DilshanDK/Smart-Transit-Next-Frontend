import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

function decodeJwt(token: string) {
  try {
    const base64Url = token.split('.')[1];
    if (!base64Url) return null;
    const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
    const jsonPayload = decodeURIComponent(
      atob(base64)
        .split('')
        .map((c) => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
        .join('')
    );
    return JSON.parse(jsonPayload);
  } catch {
    return null;
  }
}

export function middleware(request: NextRequest) {
  const token = request.cookies.get('transit_token')?.value;
  const { pathname } = request.nextUrl;

  // Decode token to get user role
  const payload = token ? decodeJwt(token) : null;
  const role = payload?.role; // 'passenger' | 'driver' | 'company' | 'admin'

  // 1. Guard Passenger Portal
  if (pathname.startsWith('/passenger/dashboard')) {
    if (!token || role !== 'passenger') {
      const response = NextResponse.redirect(new URL('/login', request.url));
      // Clear token cookie if it is invalid or has wrong role
      if (token) {
        response.cookies.delete('transit_token');
        response.cookies.delete('transit_refresh_token');
      }
      return response;
    }
  }

  // 2. Guard Company Portal
  if (pathname.startsWith('/company/dashboard')) {
    if (!token || role !== 'company') {
      const response = NextResponse.redirect(new URL('/login', request.url));
      // Clear token cookie if it is invalid or has wrong role
      if (token) {
        response.cookies.delete('transit_token');
        response.cookies.delete('transit_refresh_token');
      }
      return response;
    }
  }

  // 2b. Guard Super Admin Portal
  if (pathname.startsWith('/admin/dashboard')) {
    if (!token || role !== 'admin') {
      const response = NextResponse.redirect(new URL('/login', request.url));
      if (token) {
        response.cookies.delete('transit_token');
        response.cookies.delete('transit_refresh_token');
      }
      return response;
    }
  }

  // 3. Prevent logged-in users from accessing the login page
  if (pathname === '/login') {
    if (token && role) {
      if (role === 'passenger') {
        return NextResponse.redirect(new URL('/passenger/dashboard', request.url));
      }
      if (role === 'company') {
        return NextResponse.redirect(new URL('/company/dashboard', request.url));
      }
      if (role === 'admin') {
        return NextResponse.redirect(new URL('/admin/dashboard', request.url));
      }
    }
  }

  // 4. Redirect root to their dashboard if logged in, else allow landing page
  if (pathname === '/') {
    if (token && role) {
      if (role === 'passenger') {
        return NextResponse.redirect(new URL('/passenger/dashboard', request.url));
      }
      if (role === 'company') {
        return NextResponse.redirect(new URL('/company/dashboard', request.url));
      }
      if (role === 'admin') {
        return NextResponse.redirect(new URL('/admin/dashboard', request.url));
      }
    }
  } return NextResponse.next();
}

// Specify the paths that the middleware should run on
export const config = {
  matcher: [
    '/',
    '/login',
    '/passenger/:path*',
    '/company/:path*',
    '/admin/:path*',
  ],
};
