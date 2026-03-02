import { Outlet } from 'react-router-dom';
import Sidebar from '@/components/layout/Sidebar';
import Header from '@/components/layout/Header';
import { useWebSocket } from '@/lib/websocket';
import { useUIStore } from '@/stores/ui';
import { cn } from '@/lib/utils';

export default function MainLayout() {
  // Initialize WebSocket connection
  useWebSocket();
  
  const { sidebarOpen, sidebarCollapsed } = useUIStore();

  return (
    <div className="min-h-screen bg-background">
      {/* Sidebar */}
      <Sidebar />

      {/* Main content */}
      <div
        className={cn(
          'transition-all duration-300',
          sidebarOpen
            ? sidebarCollapsed
              ? 'lg:pl-20'
              : 'lg:pl-64'
            : ''
        )}
      >
        {/* Header */}
        <Header />

        {/* Page content */}
        <main className="p-4 lg:p-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
