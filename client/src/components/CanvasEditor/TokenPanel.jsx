import React from 'react';
import { TOKENS, tokenLabel } from '../../utils/tokenHelpers.js';

/**
 * TokenPanel — renders one button per supported token.
 * Clicking a button calls onAddToken(tokenString).
 *
 * @param {Object} props
 * @param {(token: string) => void} props.onAddToken
 */
export default function TokenPanel({ onAddToken }) {
  return (
    <div className="token-panel">
      <p className="token-panel__title">Tokens</p>
      <div className="token-panel__buttons">
        {TOKENS.map((token) => (
          <button
            key={token}
            className="token-btn"
            onClick={() => onAddToken(token)}
            title={`Insert ${tokenLabel(token)}`}
            type="button"
          >
            <span style={{ fontFamily: 'monospace', fontSize: '11px', opacity: 0.7 }}>
              {token}
            </span>
            <br />
            <span style={{ fontSize: '11px' }}>{tokenLabel(token)}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
