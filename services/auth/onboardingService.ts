import { apiRequest } from '@/services/api/client';

export interface OnboardingData {
  educationLevel: string;
  educationBoard: string;
  subjects: string[];
  learningGoals: string[];
  examInterests: string[];
  preferredLanguage: string;
  learningStyles: string[];
  studyReminder: string;
}

export interface OnboardingResponse {
  onboarding: (OnboardingData & { userId: string; completed: boolean; updatedAt: string }) | null;
  onboardingCompleted: boolean;
}

export const onboardingService = {
  getOnboarding(): Promise<OnboardingResponse> {
    return apiRequest<OnboardingResponse>('/onboarding');
  },

  saveOnboarding(data: OnboardingData): Promise<OnboardingResponse> {
    return apiRequest<OnboardingResponse>('/onboarding', {
      method: 'PUT',
      body: data,
    });
  },
};
