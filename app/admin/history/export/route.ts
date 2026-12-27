import { exportContent } from '@/features/content-admin/export'
export async function GET(request: Request) {
  return exportContent('history', request)
}
