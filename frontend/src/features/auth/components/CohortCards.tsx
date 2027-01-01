import { Sparkles } from 'lucide-react';
import { experienceIds, type Experience } from '@/features/onboarding/experience-data';

import { cohortCards } from '../cohort-data';

export function CohortCards({
  selected,
  onSelect,
  login = false,
}: {
  selected?: Experience;
  onSelect: (cohort: Experience) => void;
  login?: boolean;
}) {
  const Card = login ? 'div' : 'label';
  return (
    <div className="auth-cohorts">
      {experienceIds.map((id) => {
        const card = cohortCards[id];
        const Icon = card.icon;
        const label = login ? card.login : card.title;
        return (
          <Card key={id} className="auth-cohort">
            {login ? (
              <button
                className="auth-cohort-control"
                type="button"
                aria-haspopup="dialog"
                aria-label={label}
                onClick={() => onSelect(id)}
              />
            ) : (
              <input
                className="auth-cohort-control"
                type="radio"
                name="cohort"
                value={id}
                checked={selected === id}
                onChange={() => onSelect(id)}
                aria-label={label}
              />
            )}
            <span className="auth-cohort-emblem" aria-hidden="true">
              <Icon size={22} />
              <Sparkles className="auth-cohort-spark" size={13} />
            </span>
            <strong>{label}</strong>
            <span className="auth-cohort-detail">{card.detail}</span>
          </Card>
        );
      })}
    </div>
  );
}
