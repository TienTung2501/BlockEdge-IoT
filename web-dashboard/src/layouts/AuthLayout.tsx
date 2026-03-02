import { Outlet } from 'react-router-dom';
import { Shield } from 'lucide-react';

export default function AuthLayout() {
  return (
    <div className="min-h-screen flex">
      {/* Left side - Branding */}
      <div className="hidden lg:flex lg:w-1/2 bg-primary p-12 flex-col justify-between">
        <div className="flex items-center gap-2 text-primary-foreground">
          <Shield className="h-8 w-8" />
          <span className="text-2xl font-bold">IoT Edge</span>
        </div>

        <div className="space-y-6">
          <h1 className="text-4xl font-bold text-primary-foreground">
            Secure IoT Authentication System
          </h1>
          <p className="text-lg text-primary-foreground/80">
            Lightweight authentication protocol for IoT edge devices using ChaCha20-Poly1305
            encryption and blockchain-based identity management.
          </p>

          <div className="grid grid-cols-2 gap-4 mt-8">
            <div className="bg-primary-foreground/10 rounded-lg p-4">
              <div className="text-3xl font-bold text-primary-foreground">256-bit</div>
              <div className="text-sm text-primary-foreground/80">ChaCha20 Encryption</div>
            </div>
            <div className="bg-primary-foreground/10 rounded-lg p-4">
              <div className="text-3xl font-bold text-primary-foreground">HoBAC</div>
              <div className="text-sm text-primary-foreground/80">Access Control</div>
            </div>
            <div className="bg-primary-foreground/10 rounded-lg p-4">
              <div className="text-3xl font-bold text-primary-foreground">Cardano</div>
              <div className="text-sm text-primary-foreground/80">Blockchain</div>
            </div>
            <div className="bg-primary-foreground/10 rounded-lg p-4">
              <div className="text-3xl font-bold text-primary-foreground">3-Phase</div>
              <div className="text-sm text-primary-foreground/80">Auth Protocol</div>
            </div>
          </div>
        </div>

        <div className="text-primary-foreground/60 text-sm">
          © 2024 IoT Edge Authentication System. All rights reserved.
        </div>
      </div>

      {/* Right side - Auth forms */}
      <div className="flex-1 flex items-center justify-center p-8">
        <div className="w-full max-w-md">
          {/* Mobile logo */}
          <div className="lg:hidden flex items-center justify-center gap-2 mb-8">
            <Shield className="h-8 w-8 text-primary" />
            <span className="text-2xl font-bold">IoT Edge</span>
          </div>

          <Outlet />
        </div>
      </div>
    </div>
  );
}
