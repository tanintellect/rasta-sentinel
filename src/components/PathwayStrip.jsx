import React from 'react';
import { STAGES, stageIndex } from '../constants';

/**
 * PathwayStrip — Mini conduit showing a single patient's journey.
 * Props:
 *   completedStages: string[] — stage keys that are confirmed
 *   failedAtStage: string|null — the stage where failure occurred
 *   activeStage: string|null — current/in-progress stage
 */
export default function PathwayStrip({ completedStages = [], failedAtStage = null, activeStage = null }) {
  const completedSet = new Set(completedStages);
  const failedIdx = failedAtStage ? stageIndex(failedAtStage) : -1;

  return (
    <div className="pathway-strip" role="img" aria-label="Patient pathway progress">
      {STAGES.map((stage, i) => {
        let nodeClass = 'pathway-node ';
        if (failedAtStage && i >= failedIdx && !completedSet.has(stage.key)) {
          nodeClass += 'failed';
        } else if (completedSet.has(stage.key)) {
          nodeClass += 'completed';
        } else if (stage.key === activeStage) {
          nodeClass += 'active';
        } else {
          nodeClass += 'pending';
        }

        // Connector before this node (skip first)
        let connectorClass = 'pathway-connector ';
        if (i > 0) {
          const prevCompleted = completedSet.has(STAGES[i - 1].key);
          const currCompleted = completedSet.has(stage.key);
          if (failedAtStage && i === failedIdx) {
            connectorClass += 'failed';
          } else if (prevCompleted && currCompleted) {
            connectorClass += 'completed';
          }
        }

        return (
          <React.Fragment key={stage.key}>
            {i > 0 && <div className={connectorClass} />}
            <div className={nodeClass} title={stage.label}>
              {completedSet.has(stage.key) ? '✓' : stage.shortLabel}
            </div>
          </React.Fragment>
        );
      })}
    </div>
  );
}
