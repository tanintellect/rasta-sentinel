import React from 'react';
import KPIHeader from './KPIHeader';
import PathwayConduitExplorer from './PathwayConduitExplorer';
import RepairTicketBoard from './RepairTicketBoard';
import TrendView from './TrendView';

const Dashboard = () => {
  return (
    <div className="dashboard-layout fade-in">
      <KPIHeader />
      <PathwayConduitExplorer />
      <div style={{ display: 'flex', gap: '1.5rem', marginTop: '1.5rem', flexWrap: 'wrap' }}>
        <div style={{ flex: '2 1 600px', minWidth: 0 }}>
          <RepairTicketBoard />
        </div>
        <div style={{ flex: '1 1 350px', minWidth: 0 }}>
          <TrendView />
        </div>
      </div>
    </div>
  );
};

export default Dashboard;
