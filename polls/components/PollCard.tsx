// ============================================================================
// Polls — PollCard Component
// ============================================================================

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { observer } from 'mobx-react-lite';
import { useStore } from '../../core/useStore';     // hypothetical store hook
import { PollType, PollState, LoadingState } from '../types';
import type {
  Poll,
  PollOption,
  PollResultsResponse,
  PollOptionResult,
  PollSelection,
} from '../types';

// ── Props ──────────────────────────────────────────────────────────────────

interface PollCardProps {
  pollId: string;
  className?: string;
  onDelete?: (pollId: string) => void;
  onExpandImage?: (imageUrl: string) => void;
}

// ── Internal State ─────────────────────────────────────────────────────────

interface PollCardLocalState {
  selectedOptionId: string | null;         // for simple polls
  rankedSelection: string[];               // ordered optionIds for ranked choice
  customResponse: string;
  showResults: boolean;
  hasVoted: boolean;
}

// ── Sub-Components (stubs) ─────────────────────────────────────────────────

const PollHeader: React.FC<{
  title: string;
  creatorId: string;
  expiresAt: string;
  isClosed: boolean;
}> = () => <div className="poll-header" />;

const PollOptionItem: React.FC<{
  option: PollOption;
  isSelected: boolean;
  rank: number | null;
  type: PollType;
  onSelect: () => void;
  onImageExpand?: (url: string) => void;
}> = () => <div className="poll-option-item" />;

const PollImage: React.FC<{
  url: string;
  onExpand?: (url: string) => void;
}> = () => <div className="poll-image" />;

const CustomOptionInput: React.FC<{
  value: string;
  onChange: (value: string) => void;
  disabled: boolean;
}> = () => <input className="poll-custom-input" />;

const PollResults: React.FC<{
  results: PollOptionResult[];
  totalVotes: number;
  isAnonymous: boolean;
  rankedRounds?: PollResultsResponse['rankedRounds'];
}> = () => <div className="poll-results" />;

const VoterAvatars: React.FC<{
  voterIds: string[];
  limit?: number;
}> = () => <div className="poll-voter-avatars" />;

// ── Main Component ─────────────────────────────────────────────────────────

const PollCard: React.FC<PollCardProps> = ({ pollId, onDelete, onExpandImage }) => {
  const store = useStore();
  const poll = store.pollStore.getPoll(pollId);
  const results = store.pollStore.getResults(pollId);
  const loading = store.pollStore.getLoadingState(pollId);
  const error = store.pollStore.getError(pollId);

  const [local, setLocal] = useState<PollCardLocalState>({
    selectedOptionId: null,
    rankedSelection: [],
    customResponse: '',
    showResults: false,
    hasVoted: false,
  });

  // Fetch poll data on mount if not already loaded
  useEffect(() => {
    if (!poll) {
      store.pollStore.fetchResults(pollId);
    }
  }, [pollId, poll, store.pollStore]);

  const isClosed = poll?.state === PollState.Closed;
  const isRanked = poll?.type === PollType.RankedChoice;

  // Show results if the user has voted, or the poll is closed
  const canShowResults = local.showResults || local.hasVoted || isClosed;

  // ── Handlers ─────────────────────────────────────────────────────────────

  const handleSimpleSelect = useCallback(
    (optionId: string) => {
      setLocal((prev) => ({ ...prev, selectedOptionId: optionId }));
    },
    [],
  );

  const handleRankedSelect = useCallback(
    (optionId: string) => {
      setLocal((prev) => {
        const already = prev.rankedSelection.indexOf(optionId);
        if (already !== -1) {
          // Deselect: remove it
          return {
            ...prev,
            rankedSelection: prev.rankedSelection.filter((id) => id !== optionId),
          };
        }
        // Select: append to end of ranking
        if (prev.rankedSelection.length >= (poll?.maxOptionsPerVoter ?? 1)) {
          return prev;
        }
        return {
          ...prev,
          rankedSelection: [...prev.rankedSelection, optionId],
        };
      });
    },
    [poll?.maxOptionsPerVoter],
  );

  const handleSubmitVote = useCallback(async () => {
    if (!poll) return;

    if (isRanked) {
      if (local.rankedSelection.length === 0) return;
      const votes = local.rankedSelection.map((optionId, idx) => ({
        optionId,
        rank: idx + 1,
      }));
      await store.pollStore.vote(pollId, { votes });
    } else {
      if (!local.selectedOptionId) return;
      await store.pollStore.vote(pollId, { optionId: local.selectedOptionId });
    }

    setLocal((prev) => ({ ...prev, hasVoted: true, showResults: true }));
  }, [poll, pollId, isRanked, local, store.pollStore]);

  const handleClosePoll = useCallback(async () => {
    await store.pollStore.closePoll(pollId);
  }, [pollId, store.pollStore]);

  // ── Derived State ────────────────────────────────────────────────────────

  const resultsVisible = useMemo(() => {
    if (!poll) return false;
    if (poll.state === PollState.Closed) return true;
    return local.showResults || local.hasVoted;
  }, [poll, local.showResults, local.hasVoted]);

  // ── Loading / Error States ───────────────────────────────────────────────

  if (loading === LoadingState.Loading && !poll) {
    return <div className="poll-card poll-card--loading">Loading poll…</div>;
  }

  if (error && !poll) {
    return <div className="poll-card poll-card--error">Failed to load poll: {error}</div>;
  }

  if (!poll) {
    return null;
  }

  // ── Render ───────────────────────────────────────────────────────────────

  return (
    <div className={`poll-card ${resultsVisible ? 'poll-card--results' : 'poll-card--voting'}`}>
      <PollHeader
        title={poll.title}
        creatorId={poll.createdBy}
        expiresAt={poll.expiresAt}
        isClosed={isClosed}
      />

      {!resultsVisible && (
        <div className="poll-options">
          {poll.options.map((option) => (
            <PollOptionItem
              key={option.id}
              option={option}
              isSelected={
                isRanked
                  ? local.rankedSelection.includes(option.id)
                  : local.selectedOptionId === option.id
              }
              rank={
                isRanked
                  ? local.rankedSelection.indexOf(option.id) + 1
                  : null
              }
              type={poll.type}
              onSelect={() =>
                isRanked ? handleRankedSelect(option.id) : handleSimpleSelect(option.id)
              }
              onImageExpand={onExpandImage}
            />
          ))}

          {poll.allowCustomResponses && (
            <CustomOptionInput
              value={local.customResponse}
              onChange={(val) => setLocal((prev) => ({ ...prev, customResponse: val }))}
              disabled={local.hasVoted}
            />
          )}

          <button
            className="poll-submit"
            disabled={
              local.hasVoted ||
              (isRanked
                ? local.rankedSelection.length === 0
                : !local.selectedOptionId)
            }
            onClick={handleSubmitVote}
          >
            {local.hasVoted ? 'Vote Recorded' : 'Submit Vote'}
          </button>
        </div>
      )}

      {resultsVisible && results && (
        <PollResults
          results={results.results}
          totalVotes={results.totalVotes}
          isAnonymous={poll.isAnonymous}
          rankedRounds={results.rankedRounds}
        />
      )}

      {!isClosed && (
        <button className="poll-close-btn" onClick={handleClosePoll}>
          Close Poll
        </button>
      )}

      {onDelete && (
        <button
          className="poll-delete-btn"
          onClick={() => onDelete(pollId)}
        >
          Delete
        </button>
      )}
    </div>
  );
};

export default observer(PollCard);
