import React, { useState, useCallback, useRef, useEffect, useMemo } from 'react';
import type {
  BotCommand,
  CommandOption,
  CommandInteractionOption,
  CommandResponse,
  Snowflake,
} from '../types';
import { ResponseType } from '../types';
import { apiClient } from '../api';

// ---- Props ----
interface CommandPickerProps {
  guildId: Snowflake;
  channelId: Snowflake;
  memberId: Snowflake;
  botToken?: string;
  onSend: (content: string) => void;
  onClose: () => void;
  /** Called when the picker is ready for keyboard input */
  onReady?: () => void;
}

// ---- Internal types ----
interface PickerState {
  phase: 'picker' | 'params' | 'executing' | 'response' | 'error';
  query: string;
  selectedIndex: number;
  commands: BotCommand[];
  filteredCommands: BotCommand[];
  selectedCommand: BotCommand | null;
  paramValues: Record<string, string | number | boolean>;
  response: CommandResponse | null;
  error: string | null;
}

// ---- Fuzzy match scorer ----
function scoreFuzzy(input: string, target: string): number {
  const lowered = input.toLowerCase();
  const targetLower = target.toLowerCase();
  let score = 0;
  let inputIdx = 0;

  for (let i = 0; i < targetLower.length && inputIdx < lowered.length; i++) {
    if (targetLower[i] === lowered[inputIdx]) {
      score += 10 - inputIdx;
      inputIdx++;
    }
  }

  if (inputIdx === lowered.length) {
    return score + (lowered.length === targetLower.length ? 100 : 0);
  }
  return -1;
}

// ---- Option input component ----
interface ParamInputProps {
  option: CommandOption;
  value: string | number | boolean | undefined;
  onChange: (name: string, value: string | number | boolean) => void;
}

const ParamInput = React.memo(function ParamInput({ option, value, onChange }: ParamInputProps) {
  const handleChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
      switch (option.type) {
        case 'boolean':
          onChange(option.name, (e.target as HTMLInputElement).checked);
          break;
        case 'integer':
          onChange(option.name, parseInt(e.target.value, 10) || 0);
          break;
        default:
          onChange(option.name, e.target.value);
      }
    },
    [option, onChange],
  );

  switch (option.type) {
    case 'boolean':
      return (
        <label className="cp-param cp-param--boolean">
          <span className="cp-param-label">{option.name}</span>
          <input
            type="checkbox"
            checked={Boolean(value)}
            onChange={handleChange}
          />
        </label>
      );

    case 'string': {
      const strOpt = option;
      if (strOpt.choices) {
        return (
          <label className="cp-param cp-param--select">
            <span className="cp-param-label">{option.name}</span>
            <select value={String(value ?? '')} onChange={handleChange}>
              <option value="" disabled>Select…</option>
              {strOpt.choices.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>
        );
      }
      return (
        <label className="cp-param cp-param--string">
          <span className="cp-param-label">{option.name}</span>
          <input
            type="text"
            value={String(value ?? '')}
            onChange={handleChange}
            placeholder={option.description}
            maxLength={strOpt.max_length}
          />
        </label>
      );
    }

    case 'integer': {
      const intOpt = option;
      if (intOpt.choices) {
        return (
          <label className="cp-param cp-param--select">
            <span className="cp-param-label">{option.name}</span>
            <select
              value={String(value ?? '')}
              onChange={(e) => onChange(option.name, parseInt(e.target.value, 10))}
            >
              <option value="" disabled>Select…</option>
              {intOpt.choices.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>
        );
      }
      return (
        <label className="cp-param cp-param--integer">
          <span className="cp-param-label">{option.name}</span>
          <input
            type="number"
            value={Number(value ?? '')}
            onChange={handleChange}
            min={intOpt.min_value}
            max={intOpt.max_value}
          />
        </label>
      );
    }

    case 'user':
    case 'channel':
    case 'role':
    case 'mentionable':
      return (
        <label className="cp-param cp-param--mention">
          <span className="cp-param-label">{option.name}</span>
          <input
            type="text"
            value={String(value ?? '')}
            onChange={(e) => onChange(option.name, e.target.value)}
            placeholder={`@${option.type}`}
          />
        </label>
      );

    default:
      return null;
  }
});

// ---- Main Component ----
export const CommandPicker: React.FC<CommandPickerProps> = ({
  guildId,
  channelId,
  memberId,
  botToken,
  onSend,
  onClose,
  onReady,
}) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  const [state, setState] = useState<PickerState>({
    phase: 'picker',
    query: '',
    selectedIndex: 0,
    commands: [],
    filteredCommands: [],
    selectedCommand: null,
    paramValues: {},
    response: null,
    error: null,
  });

  // ---- Fetch commands on mount ----
  useEffect(() => {
    let cancelled = false;

    async function fetchCommands() {
      try {
        const result = await apiClient.listGuildCommands(
          guildId,
          { pageSize: 100 },
          botToken,
        );
        if (!cancelled) {
          setState((prev) => ({
            ...prev,
            commands: result.data,
            filteredCommands: result.data,
          }));
        }
      } catch (err) {
        if (!cancelled) {
          setState((prev) => ({
            ...prev,
            error: 'Failed to load commands',
            filteredCommands: [],
          }));
        }
      }
    }

    fetchCommands();
    return () => {
      cancelled = true;
    };
  }, [guildId, botToken]);

  // ---- Focus input on mount ----
  useEffect(() => {
    inputRef.current?.focus();
    onReady?.();
  }, [onReady]);

  // ---- Filter on query change ----
  useEffect(() => {
    const q = state.query.trim();

    if (!q) {
      setState((prev) => ({ ...prev, filteredCommands: prev.commands }));
    } else {
      const scored = state.commands
        .map((cmd) => ({ cmd, score: scoreFuzzy(q, cmd.name) }))
        .filter((x) => x.score >= 0)
        .sort((a, b) => b.score - a.score);

      setState((prev) => ({
        ...prev,
        filteredCommands: scored.map((x) => x.cmd),
        selectedIndex: 0,
      }));
    }
  }, [state.query, state.commands]);

  // ---- Scroll selected into view ----
  useEffect(() => {
    const active = listRef.current?.querySelector('[data-selected="true"]');
    active?.scrollIntoView({ block: 'nearest' });
  }, [state.selectedIndex]);

  // ---- Select command ----
  const selectCommand = useCallback(
    (cmd: BotCommand) => {
      const initial: Record<string, string | number | boolean> = {};
      cmd.options.forEach((opt) => {
        if (opt.type === 'boolean') initial[opt.name] = false;
        else if (opt.type === 'integer') initial[opt.name] = 0;
        else initial[opt.name] = '';
      });

      setState((prev) => ({
        ...prev,
        phase: 'params',
        selectedCommand: cmd,
        paramValues: initial,
        error: null,
      }));
    },
    [],
  );

  // ---- Handle param change ----
  const handleParamChange = useCallback(
    (name: string, value: string | number | boolean) => {
      setState((prev) => ({
        ...prev,
        paramValues: { ...prev.paramValues, [name]: value },
      }));
    },
    [],
  );

  // ---- Execute command ----
  const handleExecute = useCallback(async () => {
    const cmd = state.selectedCommand;
    if (!cmd) return;

    const interactionOptions: CommandInteractionOption[] = cmd.options
      .filter((opt) => {
        if (opt.required) return true;
        const val = state.paramValues[opt.name];
        return val !== '' && val !== undefined;
      })
      .map((opt) => ({
        name: opt.name,
        type: opt.type,
        value: state.paramValues[opt.name],
      }));

    setState((prev) => ({ ...prev, phase: 'executing', error: null }));

    try {
      const response = await apiClient.executeCommand(
        cmd.id,
        {
          interaction: {
            id: crypto.randomUUID(),
            type: 'APPLICATION_COMMAND',
            commandId: cmd.id,
            commandName: cmd.name,
            guildId,
            channelId,
            member: {
              id: memberId,
              userId: memberId,
              roles: [],
              permissions: 0,
            },
            user: {
              id: memberId,
              username: '',
              discriminator: '0000',
            },
            data: {
              id: cmd.id,
              name: cmd.name,
              options: interactionOptions,
            },
            token: '',
            version: 1,
            appPermissions: 0,
            locale: 'en-US',
            guildLocale: 'en-US',
          },
        },
        botToken,
      );

      if (response.type === ResponseType.Deferred) {
        setState((prev) => ({
          ...prev,
          phase: 'response',
          response,
          error: null,
        }));
      } else if (response.type === ResponseType.Message) {
        onSend(response.data.content);
        onClose();
      } else if (response.type === ResponseType.Modal) {
        setState((prev) => ({
          ...prev,
          phase: 'response',
          response,
          error: null,
        }));
      }
    } catch (err: any) {
      setState((prev) => ({
        ...prev,
        phase: 'error',
        error: err?.body?.message ?? err?.message ?? 'Command execution failed',
      }));
    }
  }, [state.selectedCommand, state.paramValues, guildId, channelId, memberId, botToken, onSend, onClose]);

  // ---- Key handler ----
  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (state.phase === 'picker') {
        switch (e.key) {
          case 'ArrowDown':
            e.preventDefault();
            setState((prev) => ({
              ...prev,
              selectedIndex: Math.min(
                prev.selectedIndex + 1,
                prev.filteredCommands.length - 1,
              ),
            }));
            break;
          case 'ArrowUp':
            e.preventDefault();
            setState((prev) => ({
              ...prev,
              selectedIndex: Math.max(prev.selectedIndex - 1, 0),
            }));
            break;
          case 'Enter':
            e.preventDefault();
            if (state.filteredCommands[state.selectedIndex]) {
              selectCommand(state.filteredCommands[state.selectedIndex]);
            }
            break;
          case 'Escape':
            e.preventDefault();
            onClose();
            break;
        }
      } else if (state.phase === 'params') {
        switch (e.key) {
          case 'Escape':
            e.preventDefault();
            setState((prev) => ({
              ...prev,
              phase: 'picker',
              selectedCommand: null,
              paramValues: {},
            }));
            break;
          case 'Enter':
            if (!(e as any).shiftKey) {
              e.preventDefault();
              handleExecute();
            }
            break;
        }
      }
    },
    [state.phase, state.filteredCommands, state.selectedIndex, selectCommand, handleExecute, onClose],
  );

  // ---- Render ----
  if (state.phase === 'params' && state.selectedCommand) {
    return (
      <div className="cp-overlay" onKeyDown={handleKeyDown}>
        <div className="cp-panel cp-panel--params">
          <div className="cp-header">
            <span className="cp-command-name">/{state.selectedCommand.name}</span>
            <span className="cp-command-desc">{state.selectedCommand.description}</span>
          </div>

          <div className="cp-params">
            {state.selectedCommand.options.map((opt) => (
              <ParamInput
                key={opt.name}
                option={opt}
                value={state.paramValues[opt.name]}
                onChange={handleParamChange}
              />
            ))}
            {state.selectedCommand.options.length === 0 && (
              <p className="cp-no-params">No parameters required</p>
            )}
          </div>

          {state.error && <div className="cp-error">{state.error}</div>}

          <div className="cp-actions">
            <button
              className="cp-btn cp-btn--secondary"
              onClick={() =>
                setState((prev) => ({
                  ...prev,
                  phase: 'picker',
                  selectedCommand: null,
                  paramValues: {},
                }))
              }
            >
              Back
            </button>
            <button
              className="cp-btn cp-btn--primary"
              onClick={handleExecute}
              disabled={state.phase === 'executing'}
            >
              {state.phase === 'executing' ? 'Sending…' : 'Send'}
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (state.phase === 'response' && state.response) {
    return (
      <div className="cp-overlay">
        <div className="cp-panel cp-panel--response">
          <p>Command executed. Response received.</p>
          <button className="cp-btn cp-btn--primary" onClick={onClose}>
            Close
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="cp-overlay" onKeyDown={handleKeyDown}>
      <div className="cp-panel cp-panel--picker">
        <input
          ref={inputRef}
          className="cp-search"
          type="text"
          placeholder="Search commands…"
          value={state.query}
          onChange={(e) =>
            setState((prev) => ({ ...prev, query: e.target.value }))
          }
          onKeyDown={handleKeyDown}
        />

        {state.error && (
          <div className="cp-error">
            {state.error}
            <button
              className="cp-btn cp-btn--retry"
              onClick={() =>
                setState((prev) => ({
                  ...prev,
                  error: null,
                  phase: 'picker',
                }))
              }
            >
              Retry
            </button>
          </div>
        )}

        {state.phase === 'picker' && state.filteredCommands.length === 0 && !state.error && (
          <div className="cp-empty">
            {state.query ? `No command matching "${state.query}"` : 'No commands available'}
          </div>
        )}

        <div ref={listRef} className="cp-list">
          {state.filteredCommands.map((cmd, idx) => (
            <div
              key={cmd.id}
              className={`cp-item ${idx === state.selectedIndex ? 'cp-item--selected' : ''}`}
              data-selected={idx === state.selectedIndex}
              onClick={() => selectCommand(cmd)}
              onMouseEnter={() =>
                setState((prev) => ({ ...prev, selectedIndex: idx }))
              }
            >
              <span className="cp-item-name">/{cmd.name}</span>
              <span className="cp-item-desc">{cmd.description}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export default CommandPicker;
