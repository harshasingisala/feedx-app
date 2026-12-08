import { supabase } from '@/lib/supabase';
import { BaseRepository } from './BaseRepository';
import { sanitizeFilterString } from '@/utils/validation';

export class ResourceRepository extends BaseRepository {
  public static async getResourcesForStudent(
    user: any, 
    page: number = 1, 
    limit: number = 30, 
    search: string = '', 
    filters: any = {}
  ) {
    return this.execute(async (signal) => {
      let query = supabase
        .from('resources')
        .select('id, title, type, file_url, created_at, uploaded_by, college_id, semester, branch, subject');

      const safeCollegeId = sanitizeFilterString(user?.college_id || '');
      if (user?.role === 'student' && safeCollegeId) {
        query = query.or(`college_id.eq.${safeCollegeId},college_id.is.null`);
      }

      const safeSearch = sanitizeFilterString(search);
      if (safeSearch) {
        query = query.or(`title.ilike.%${safeSearch}%,subject.ilike.%${safeSearch}%`);
      }

      if (filters?.type) {
        query = query.eq('type', filters.type);
      }

      const from = (page - 1) * limit;
      const to = from + limit - 1;

      return query.order('created_at', { ascending: false }).range(from, to).abortSignal(signal as any);
    }, 'Fetch Resources');
  }

  public static async adminListNotes() {
    return this.execute(async (signal) => {
      return supabase
        .from('resources')
        .select('id, title, type, file_url, created_at, uploaded_by, college_id')
        .order('created_at', { ascending: false })
        .abortSignal(signal as any);
    }, 'Admin List Notes');
  }

  public static async adminDeleteNote(id: string) {
    return this.execute(async (signal) => {
      return supabase.from('resources').delete().eq('id', id).abortSignal(signal as any);
    }, 'Admin Delete Note');
  }
}
