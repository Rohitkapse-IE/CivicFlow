export function exportComplaintsToCsv(complaints = [], filename = 'civicflow-anonymous-reports.csv') {
  const headers = [
    'Tracking ID',
    'Title',
    'Category',
    'Severity',
    'Status',
    'Location Precision',
    'Location Address',
    'Ward',
    'Latitude',
    'Longitude',
    'AI Predicted Category',
    'AI Recommended Department',
    'AI Severity',
    'AI Method',
    'Assigned Department',
    'Assigned Officer',
    'Submitted At',
    'Resolved At',
  ];

  const escapeCell = (val) => {
    const str = val == null ? '' : String(val);
    if (/[",\n\r]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const rows = complaints.map((c) => [
    c.tracking_id,
    c.title,
    c.category,
    c.priority,
    c.status,
    c.location_precision || 'none',
    c.location_address || '',
    c.ward || '',
    c.latitude ?? '',
    c.longitude ?? '',
    c.ai_predicted_category || '',
    c.ai_recommended_department || '',
    c.ai_severity || '',
    c.ai_analysis_method || '',
    c.department_name || '',
    c.assigned_officer || '',
    c.created_at || '',
    c.resolved_at || '',
  ]);

  const csvContent = [headers, ...rows]
    .map((row) => row.map(escapeCell).join(','))
    .join('\r\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
