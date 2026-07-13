// ============================================================================
// Polls — PollCreateModal Component
// ============================================================================

import React, { useCallback, useState } from 'react';
import { observer } from 'mobx-react-lite';
import { useStore } from '../../core/useStore';
import { PollType, LoadingState } from '../types';
import type { CreatePollOptionRequest } from '../types';

// ── Constants ──────────────────────────────────────────────────────────────

const MIN_OPTIONS = 2;
const MAX_OPTIONS = 25;
const MAX_TITLE_LENGTH = 300;
const MIN_DURATION = 1;      // 1 minute
const MAX_DURATION = 10080;  // 7 days

const DURATION_PRESETS = [
  { label: '5 min', value: 5 },
  { label: '30 min', value: 30 },
  { label: '1 hour', value: 60 },
  { label: '6 hours', value: 360 },
  { label: '24 hours', value: 1440 },
  { label: '3 days', value: 4320 },
  { label: '7 days', value: 10080 },
] as const;

// ── Props ──────────────────────────────────────────────────────────────────

interface PollCreateModalProps {
  guildId: string;
  channelId: string;
  isOpen: boolean;
  onClose: () => void;
  onCreated?: (pollId: string) => void;
}

// ── Internal State ─────────────────────────────────────────────────────────

interface PollFormState {
  title: string;
  type: PollType;
  options: CreatePollOptionRequest[];
  duration: number;
  allowCustomResponses: boolean;
  isAnonymous: boolean;
  errors: Record<string, string>;
}

// ── Validation ─────────────────────────────────────────────────────────────

function validateForm(state: PollFormState): Record<string, string> {
  const errors: Record<string, string> = {};

  if (!state.title.trim()) {
    errors.title = 'Title is required';
  } else if (state.title.length > MAX_TITLE_LENGTH) {
    errors.title = `Title must be under ${MAX_TITLE_LENGTH} characters`;
  }

  if (state.options.length < MIN_OPTIONS) {
    errors.options = `At least ${MIN_OPTIONS} options are required`;
  } else if (state.options.length > MAX_OPTIONS) {
    errors.options = `Maximum ${MAX_OPTIONS} options allowed`;
  } else {
    state.options.forEach((opt, idx) => {
      if (!opt.text.trim()) {
        errors[`option_${idx}`] = `Option ${idx + 1} text is required`;
      }
    });
  }

  if (state.duration < MIN_DURATION || state.duration > MAX_DURATION) {
    errors.duration = `Duration must be between ${MIN_DURATION} min and ${MAX_DURATION} min`;
  }

  return errors;
}

// ── Sub-Components (stubs) ─────────────────────────────────────────────────

const OptionRow: React.FC<{
  index: number;
  text: string;
  image?: File;
  error?: string;
  canRemove: boolean;
  onTextChange: (value: string) => void;
  onImageChange: (file: File | undefined) => void;
  onRemove: () => void;
}> = () => <div className="poll-option-row" />;

const PollPreview: React.FC<{
  title: string;
  options: CreatePollOptionRequest[];
  type: PollType;
  isAnonymous: boolean;
}> = () => <div className="poll-preview" />;

// ── Main Component ─────────────────────────────────────────────────────────

const PollCreateModal: React.FC<PollCreateModalProps> = ({
  guildId,
  channelId,
  isOpen,
  onClose,
  onCreated,
}) => {
  const store = useStore();

  const [form, setForm] = useState<PollFormState>({
    title: '',
    type: PollType.Simple,
    options: [
      { text: '', image: undefined },
      { text: '', image: undefined },
    ],
    duration: 60,
    allowCustomResponses: false,
    isAnonymous: false,
    errors: {},
  });

  const [submitting, setSubmitting] = useState(false);

  // ── Field Handlers ───────────────────────────────────────────────────────

  const setTitle = useCallback(
    (value: string) => setForm((prev) => ({ ...prev, title: value, errors: {} })),
    [],
  );

  const setType = useCallback(
    (value: PollType) => setForm((prev) => ({ ...prev, type: value, errors: {} })),
    [],
  );

  const setDuration = useCallback(
    (value: number) => setForm((prev) => ({ ...prev, duration: value, errors: {} })),
    [],
  );

  const setCustomResponses = useCallback(
    (value: boolean) => setForm((prev) => ({ ...prev, allowCustomResponses: value })),
    [],
  );

  const setAnonymous = useCallback(
    (value: boolean) => setForm((prev) => ({ ...prev, isAnonymous: value })),
    [],
  );

  // ── Option Handlers ──────────────────────────────────────────────────────

  const addOption = useCallback(() => {
    setForm((prev) => {
      if (prev.options.length >= MAX_OPTIONS) return prev;
      return {
        ...prev,
        options: [...prev.options, { text: '', image: undefined }],
        errors: {},
      };
    });
  }, []);

  const removeOption = useCallback((index: number) => {
    setForm((prev) => {
      if (prev.options.length <= MIN_OPTIONS) return prev;
      return {
        ...prev,
        options: prev.options.filter((_, i) => i !== index),
        errors: {},
      };
    });
  }, []);

  const updateOptionText = useCallback((index: number, text: string) => {
    setForm((prev) => ({
      ...prev,
      options: prev.options.map((opt, i) => (i === index ? { ...opt, text } : opt)),
      errors: {},
    }));
  }, []);

  const updateOptionImage = useCallback((index: number, image?: File) => {
    setForm((prev) => ({
      ...prev,
      options: prev.options.map((opt, i) => (i === index ? { ...opt, image } : opt)),
    }));
  }, []);

  // ── Submit Handler ───────────────────────────────────────────────────────

  const handleSubmit = useCallback(async () => {
    const errors = validateForm(form);
    if (Object.keys(errors).length > 0) {
      setForm((prev) => ({ ...prev, errors }));
      return;
    }

    setSubmitting(true);

    try {
      const poll = await store.pollStore.createPoll({
        guildId,
        channelId,
        title: form.title.trim(),
        type: form.type,
        options: form.options,
        duration: form.duration,
        allowCustomResponses: form.allowCustomResponses,
        isAnonymous: form.isAnonymous,
      });

      onCreated?.(poll.id);
      onClose();
    } catch {
      // Error is set in store; surface to user via store.pollStore.getError('create')
    } finally {
      setSubmitting(false);
    }
  }, [form, guildId, channelId, store.pollStore, onCreated, onClose]);

  // ── Render ───────────────────────────────────────────────────────────────

  if (!isOpen) return null;

  const createLoading = store.pollStore.getLoadingState('create');
  const createError = store.pollStore.getError('create');
  const isRanked = form.type === PollType.RankedChoice;

  return (
    <div className="poll-create-overlay" onClick={onClose}>
      <div className="poll-create-modal" onClick={(e) => e.stopPropagation()}>
        <header className="poll-create-header">
          <h2>Create a Poll</h2>
          <button className="poll-create-close" onClick={onClose}>
            &times;
          </button>
        </header>

        {/* Title Input */}
        <div className="poll-create-field">
          <label htmlFor="poll-title">Question / Title</label>
          <input
            id="poll-title"
            type="text"
            maxLength={MAX_TITLE_LENGTH}
            placeholder="What would you like to ask?"
            value={form.title}
            onChange={(e) => setTitle(e.target.value)}
          />
          <span className="poll-create-charcount">
            {form.title.length}/{MAX_TITLE_LENGTH}
          </span>
          {form.errors.title && (
            <span className="poll-create-error">{form.errors.title}</span>
          )}
        </div>

        {/* Duration Selector */}
        <div className="poll-create-field">
          <label>Duration</label>
          <div className="poll-duration-presets">
            {DURATION_PRESETS.map((preset) => (
              <button
                key={preset.value}
                className={`poll-duration-btn ${form.duration === preset.value ? 'active' : ''}`}
                onClick={() => setDuration(preset.value)}
              >
                {preset.label}
              </button>
            ))}
          </div>
          {form.errors.duration && (
            <span className="poll-create-error">{form.errors.duration}</span>
          )}
        </div>

        {/* Options Editor */}
        <div className="poll-create-field">
          <label>Options</label>
          <div className="poll-options-list">
            {form.options.map((option, idx) => (
              <OptionRow
                key={idx}
                index={idx}
                text={option.text}
                image={option.image}
                error={form.errors[`option_${idx}`]}
                canRemove={form.options.length > MIN_OPTIONS}
                onTextChange={(val) => updateOptionText(idx, val)}
                onImageChange={(file) => updateOptionImage(idx, file)}
                onRemove={() => removeOption(idx)}
              />
            ))}
          </div>
          {form.options.length < MAX_OPTIONS && (
            <button className="poll-add-option" onClick={addOption}>
              + Add Option
            </button>
          )}
          {form.errors.options && (
            <span className="poll-create-error">{form.errors.options}</span>
          )}
        </div>

        {/* Toggles */}
        <div className="poll-create-toggles">
          <label className="poll-toggle">
            <span>Ranked Choice</span>
            <input
              type="checkbox"
              checked={isRanked}
              onChange={(e) => setType(e.target.checked ? PollType.RankedChoice : PollType.Simple)}
            />
          </label>
          <label className="poll-toggle">
            <span>Anonymous Responses</span>
            <input
              type="checkbox"
              checked={form.isAnonymous}
              onChange={(e) => setAnonymous(e.target.checked)}
            />
          </label>
          <label className="poll-toggle">
            <span>Allow Custom Responses</span>
            <input
              type="checkbox"
              checked={form.allowCustomResponses}
              onChange={(e) => setCustomResponses(e.target.checked)}
            />
          </label>
        </div>

        {/* Preview */}
        <PollPreview
          title={form.title}
          options={form.options}
          type={form.type}
          isAnonymous={form.isAnonymous}
        />

        {/* Global Error */}
        {createError && (
          <div className="poll-create-error poll-create-error--global">{createError}</div>
        )}

        {/* Submit */}
        <button
          className="poll-create-submit"
          disabled={submitting || createLoading === LoadingState.Loading}
          onClick={handleSubmit}
        >
          {submitting ? 'Creating…' : 'Create Poll'}
        </button>
      </div>
    </div>
  );
};

export default observer(PollCreateModal);
