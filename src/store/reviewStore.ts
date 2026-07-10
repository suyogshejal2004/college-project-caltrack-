import { create } from 'zustand';

interface ReviewState {
  isReviewModalVisible: boolean;
  showReviewModal: () => void;
  hideReviewModal: () => void;
}

export const useReviewStore = create<ReviewState>((set) => ({
  isReviewModalVisible: false,
  showReviewModal: () => set({ isReviewModalVisible: true }),
  hideReviewModal: () => set({ isReviewModalVisible: false }),
}));
