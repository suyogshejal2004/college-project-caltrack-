import { Model } from '@nozbe/watermelondb';
import { field, text } from '@nozbe/watermelondb/decorators';

export default class Activity extends Model {
  static table = 'activities';

  @text('remote_id') remoteId!: string;
  @text('name') name!: string;
  @text('emoji') emoji!: string;
  @field('met') met!: number;
  @text('category') category!: string;
  @text('unit') unit!: string;
  
  @text('search_terms') searchTerms!: string;
  @text('tags') tags!: string;
  @field('is_verified') isVerified!: boolean;
}
