import React from 'react';
import Footer from '@theme-original/DocItem/Footer';
import DocFeedbackIssues from '@site/src/components/DocFeedbackIssues';
import DocInlineComments from '@site/src/components/DocInlineComments';

export default function FooterWrapper(props) {
  return (
    <>
      <Footer {...props} />
      <DocFeedbackIssues />
      <DocInlineComments />
    </>
  );
}

