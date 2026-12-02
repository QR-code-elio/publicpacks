import { useState, useEffect, useCallback } from "react";
import { SPONSORS } from "@/shared/lib/constants";

interface Notification {
  id: string;
  name: string;
  prize: string;
  emoji: string;
  timestamp: number;
}

// Mock data for winners - "Free Gift from [Sponsor]", sponsors taken from SPONSORS so it never drifts from the reel
const MOCK_NAMES = [
  "@emily_rose", "@mike_smith", "@sarah_j", "@james_bond", "@jess_87", "@david_k", "@sophie_m", "@thomas_01", "@olivia_tx", "@daniel_99", "@emma_lee", "@alex_cruz", "@mia_flores", "@john_doe", "@lisa_ann", "@chris_wong",
];
const MOCK_WINNERS = MOCK_NAMES.map((name, i) => ({
  name,
  prize: SPONSORS[i % SPONSORS.length].name, // brand; shown as "Free Gift from {brand}" via translations
}));

const MAX_NOTIFICATIONS = 2; // Maximum notifications on screen at once (for animation overlap)
const EMOJIS = ['🔥', '😊', '🎉', '⭐', '💫', '✨'];

export function useActivityNotifications(isEnabled: boolean = true) {
  const [notifications, setNotifications] = useState<Notification[]>([]);

  const getRandomWinner = useCallback(() => {
    const randomIndex = Math.floor(Math.random() * MOCK_WINNERS.length);
    const winner = MOCK_WINNERS[randomIndex];
    const emoji = EMOJIS[Math.floor(Math.random() * EMOJIS.length)];
    return {
      id: `${Date.now()}-${randomIndex}`,
      name: winner.name,
      prize: winner.prize,
      emoji,
      timestamp: Date.now(),
    };
  }, []);

  const addNotification = useCallback(() => {
    if (!isEnabled) return;

    const notification = getRandomWinner();
    setNotifications((prev) => {
      const updated = [notification, ...prev];
      // Keep only MAX_NOTIFICATIONS
      return updated.slice(0, MAX_NOTIFICATIONS);
    });
  }, [isEnabled, getRandomWinner]);

  const removeNotification = useCallback((id: string) => {
    setNotifications((prev) => prev.filter((n) => n.id !== id));
  }, []);

  useEffect(() => {
    if (!isEnabled) {
      setNotifications([]);
      return;
    }

    // Show first winner immediately (no delay)
    addNotification();

    // Add new notification every 4 seconds
    const interval = setInterval(() => {
      addNotification();
    }, 4000);

    return () => clearInterval(interval);
  }, [isEnabled, addNotification]);

  // Auto-remove notifications - older ones removed faster for smooth transition
  useEffect(() => {
    if (notifications.length === 0) return;

    const timers = notifications.map((notification, index) => {
      // Newer notification (index 0) stays 4.5 seconds, older (index 1) removed after 1 second
      const removeDelay = index === 0 ? 4500 : 1000;
      return setTimeout(() => {
        removeNotification(notification.id);
      }, removeDelay);
    });

    return () => {
      timers.forEach((timer) => clearTimeout(timer));
    };
  }, [notifications, removeNotification]);

  return {
    notifications,
  };
}

