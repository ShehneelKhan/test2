const copyToClipboard = (content) => {
  content = content.replace(/AI Output/g, '').replace(/SMS Content/g, '').trim();
  navigator.clipboard.writeText(content).then(() => {
    alert('Content copied to clipboard!');
  });
};