import { Platform } from 'react-native';

/**
 * App Tracking Transparency helpers.
 *
 * 241 Runners does not track users across apps/websites for advertising
 * (Guideline 2.1 / App Privacy). ATT was removed from the binary so reviewers
 * no longer see an unused NSUserTrackingUsageDescription / framework.
 */
export class TrackingTransparencyService {
  static async requestTrackingPermission(): Promise<boolean> {
    return Platform.OS !== 'ios';
  }

  static async getTrackingStatus(): Promise<string> {
    return Platform.OS === 'ios' ? 'not-applicable' : 'granted';
  }

  static async requestWithExplanation(): Promise<boolean> {
    return this.requestTrackingPermission();
  }
}
