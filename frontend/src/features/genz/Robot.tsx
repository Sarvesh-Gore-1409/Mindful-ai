import { Sparkles, Star } from 'lucide-react';
import type { AvatarState } from './journey';

export function Robot({ state = 'idle' }: { state?: AvatarState }) {
  return (
    <div className="buddy-robot" data-pose={state} aria-hidden="true">
      <div className="buddy-orbit">
        {state === 'thinking' ? <span className="buddy-question">?</span> : <Sparkles />}
        <Star />
      </div>
      <div className="buddy-metal">
        <div className="buddy-legs">
          <i />
          <i />
        </div>
        <div className="buddy-arm buddy-arm-left">
          <i />
        </div>
        <div className="buddy-arm buddy-arm-right">
          <i />
        </div>
        <div className="buddy-body">
          <i />
        </div>
        <div className="buddy-head">
          <i className="buddy-ear buddy-ear-left" />
          <i className="buddy-ear buddy-ear-right" />
          <div className="buddy-face">
            <i />
            <i />
            <b />
          </div>
          <i className="buddy-mic" />
        </div>
      </div>
      <div className="buddy-shadow" />
    </div>
  );
}
