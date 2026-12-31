import React from 'react';
import Content from '@theme-original/DocItem/Content';
import CopyMarkdownToolbar from '@site/src/components/CopyMarkdownToolbar';

export default function ContentWrapper(props) {
  return (
    <>
      <CopyMarkdownToolbar />
      <Content {...props} />
    </>
  );
}
