import { Model } from '@nozbe/watermelondb';
import { field, date, readonly } from '@nozbe/watermelondb/decorators';

/**
 * AiScan — records each AI camera scan session per user.
 * foods_detected and raw_response are stored as stringified JSON.
 * was_logged tracks whether the user actually added the scan to their food log.
 */
export default class AiScan extends Model {
  static table = 'ai_scans';

  @field('user_id')        userId!: string;        // Firebase UID
  @field('date')           date!: string;          // 'YYYY-MM-DD'
  @field('image_uri')      imageUri!: string;      // local file path or remote URL
  @field('raw_response')   rawResponse!: string;   // Stringified JSON — full AI response
  @field('foods_detected') foodsDetected!: string; // Stringified JSON array of detected items
  @field('was_logged')     wasLogged!: boolean;    // Did user log these foods?

  @readonly @date('created_at') createdAt!: Date;
  @readonly @date('updated_at') updatedAt!: Date;
}
