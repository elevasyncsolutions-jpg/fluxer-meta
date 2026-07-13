import React, { useCallback, useState } from 'react';
import { ExternalProvider, CalendarEvent } from '../types';
import * as api from '../api';

interface Props {
  events: CalendarEvent[];
  userId: string;
}

export const ExportMenu: React.FC<Props> = ({ events, userId }) => {
  const [exporting, setExporting] = useState<ExternalProvider | null>(null);

  const handleExport = useCallback(
    async (provider: ExternalProvider) => {
      setExporting(provider);
      try {
        switch (provider) {
          case ExternalProvider.ICal: {
            const { data, filename } = await api.exportIcal(events);
            downloadBlob(new Blob([data], { type: 'text/calendar' }), filename);
            break;
          }
          case ExternalProvider.GoogleCalendar: {
            const icsResult = await api.exportIcal(events);
            const icsUrl = URL.createObjectURL(
              new Blob([icsResult.data], { type: 'text/calendar' }),
            );
            const googleUrl = await api.getGoogleCalendarRedirectUrl(icsUrl);
            window.open(googleUrl, '_blank');
            break;
          }
          case ExternalProvider.Outlook: {
            const url = await api.getOutlookRedirectUrl(events);
            window.open(url, '_blank');
            break;
          }
        }
      } finally {
        setExporting(null);
      }
    },
    [events],
  );

  return (
    <div className="export-menu">
      <button disabled={exporting !== null}>
        {exporting ? 'Exporting...' : 'Export'}
      </button>
      <ul className="export-dropdown">
        <li>
          <button onClick={() => handleExport(ExternalProvider.ICal)}>
            Download iCal (.ics)
          </button>
        </li>
        <li>
          <button onClick={() => handleExport(ExternalProvider.GoogleCalendar)}>
            Add to Google Calendar
          </button>
        </li>
        <li>
          <button onClick={() => handleExport(ExternalProvider.Outlook)}>
            Add to Outlook
          </button>
        </li>
      </ul>
    </div>
  );
};

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
