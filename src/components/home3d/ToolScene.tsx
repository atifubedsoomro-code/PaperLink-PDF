import React from 'react';
import type { PdfToolTab } from '../PdfToolsPanel';
import type { ImageToolTab } from '../ImageToolsPanel';

interface ToolSceneProps {
  toolId: PdfToolTab | ImageToolTab;
  section?: 'pdf' | 'image';
}

const cssVar = (i: number, c = 0, r = 0): React.CSSProperties =>
  ({ '--i': i, '--c': c, '--r': r }) as React.CSSProperties;

export const ToolScene: React.FC<ToolSceneProps> = ({ toolId, section }) => {
  const renderScene = () => {
    // Distinguish dual-category 'pdf-to-image' by section
    if (toolId === 'pdf-to-image') {
      if (section === 'image') {
        return (
          <div className="o book">
            <b className="pg a">
              <em>PDF</em>
              <i />
              <i />
              <i />
            </b>
            <b className="ph b">
              <u />
              <s />
            </b>
          </div>
        );
      }
      return (
        <div className="o burst">
          {[0, 1, 2, 3].map((i) => (
            <b key={i} className={`frag k${i}`} style={cssVar(i, i % 2, Math.floor(i / 2))} />
          ))}
        </div>
      );
    }

    switch (toolId) {
      case 'pdf-edit':
        return (
          <div className="o edit">
            <b className="pg">
              <em>PDF</em>
              <i />
              <i />
              <i />
            </b>
            <b className="pen" />
          </div>
        );

      case 'pdf-to-word':
        return (
          <div className="o flipY">
            <b className="f">PDF</b>
            <b className="f k">DOC</b>
          </div>
        );

      case 'word-to-pdf':
        return (
          <div className="o flipX">
            <b className="f">DOC</b>
            <b className="f k">PDF</b>
          </div>
        );

      case 'ppt-to-pdf':
        return (
          <div className="o cube">
            <b className="s s1">PPT</b>
            <b className="s s2">PDF</b>
            <b className="s s3">PPT</b>
            <b className="s s4">PDF</b>
            <b className="s s5" />
            <b className="s s6" />
          </div>
        );

      case 'ppt-to-image':
        return (
          <div className="o fan">
            <b className="pg">
              <em>1</em>
              <i />
              <i />
              <i />
            </b>
            <b className="pg">
              <em>2</em>
              <i />
              <i />
              <i />
            </b>
            <b className="ph">
              <u />
              <s />
            </b>
          </div>
        );

      case 'excel-to-pdf':
        return (
          <div className="o fold">
            {Array.from({ length: 9 }, (_, i) => (
              <b key={i} className={`cell k${i}`} style={cssVar(i, i % 3, Math.floor(i / 3))} />
            ))}
            <em className="tag">PDF</em>
          </div>
        );

      case 'excel-to-image':
        return (
          <div className="o tiles">
            {Array.from({ length: 9 }, (_, i) => (
              <b key={i} className={`cell k${i}`} style={cssVar(i, i % 3, Math.floor(i / 3))} />
            ))}
          </div>
        );

      case 'pdf-to-excel':
        return (
          <div className="o bars">
            {Array.from({ length: 5 }, (_, i) => (
              <b key={i} className={`bar k${i}`} style={cssVar(i, i % 2, Math.floor(i / 2))} />
            ))}
          </div>
        );

      case 'pdf-to-ppt':
        return (
          <div className="o ring">
            {Array.from({ length: 4 }, (_, i) => (
              <b key={i} className={`slide k${i}`} style={cssVar(i, i % 2, Math.floor(i / 2))}>
                PPT
              </b>
            ))}
          </div>
        );

      case 'pdf-merge':
        return (
          <div className="o merge">
            <b className="pg a">
              <em>A</em>
              <i />
              <i />
              <i />
            </b>
            <b className="pg b">
              <em>B</em>
              <i />
              <i />
              <i />
            </b>
            <b className="pg c">
              <em>AB</em>
              <i />
              <i />
              <i />
            </b>
          </div>
        );

      case 'pdf-compress':
        return (
          <div className="o squash">
            {Array.from({ length: 5 }, (_, i) => (
              <b key={i} className={`slab k${i}`} style={cssVar(i, i % 2, Math.floor(i / 2))} />
            ))}
          </div>
        );

      case 'pdf-split':
        return (
          <div className="o split">
            <b className="pg a">
              <em>1</em>
              <i />
              <i />
              <i />
            </b>
            <b className="pg b">
              <em>2</em>
              <i />
              <i />
              <i />
            </b>
            <b className="cut" />
          </div>
        );

      case 'pdf-letterhead':
        return (
          <div className="o head">
            <b className="pg">
              <em />
              <i />
              <i />
              <i />
            </b>
            <b className="band">CO.</b>
          </div>
        );

      case 'pdf-invoice':
        return (
          <div className="o print">
            <b className="slip">
              <i />
              <i />
              <i />
              $150
            </b>
            <b className="box" />
          </div>
        );

      case 'pdf-cv':
        return (
          <div className="o cv">
            <b className="card">
              <u />
              <i />
              <i />
              <i />
            </b>
          </div>
        );

      case 'pdf-sign':
        return (
          <div className="o sign">
            <b className="pg">
              <em />
              <i />
              <i />
              <i />
            </b>
            <svg viewBox="0 0 80 30">
              <path d="M4 22C14 2 22 4 18 20S34 6 40 16s10 6 14-4 4 14 22 2" />
            </svg>
          </div>
        );

      case 'pdf-protect':
        return (
          <div className="o lock">
            <b className="shk" />
            <b className="body" />
          </div>
        );

      case 'pdf-organize':
        return (
          <div className="o swap">
            <b className="pg a">
              <em>1</em>
              <i />
              <i />
              <i />
            </b>
            <b className="pg b">
              <em>2</em>
              <i />
              <i />
              <i />
            </b>
            <b className="pg c">
              <em>3</em>
              <i />
              <i />
              <i />
            </b>
          </div>
        );

      case 'image-to-pdf':
        return (
          <div className="o drop">
            {[0, 1, 2].map((i) => (
              <b key={i} className={`ph k${i}`} style={cssVar(i, i % 2, Math.floor(i / 2))}>
                <u />
                <s />
              </b>
            ))}
            <em className="tag">PDF</em>
          </div>
        );

      case 'pdf-add-images':
        return (
          <div className="o add">
            <b className="pg">
              <em />
              <i />
              <i />
              <i />
            </b>
            <b className="ph fly">
              <u />
              <s />
            </b>
          </div>
        );

      case 'pdf-watermark-remove':
        return (
          <div className="o erase">
            <b className="pg">
              <em />
              <i />
              <i />
              <i />
            </b>
            <em className="mark">DRAFT</em>
            <b className="rub" />
          </div>
        );

      case 'pdf-watermark-add':
        return (
          <div className="o stamp">
            <b className="pg">
              <em />
              <i />
              <i />
              <i />
            </b>
            <em className="mark">#1</em>
            <b className="die" />
          </div>
        );

      case 'pdf-scan-crop':
        return (
          <div className="o scan">
            <b className="pg">
              <em>SCAN</em>
              <i />
              <i />
              <i />
            </b>
            <b className="beam" />
            {[0, 1, 2, 3].map((i) => (
              <b key={i} className={`cn k${i}`} style={cssVar(i, i % 2, Math.floor(i / 2))} />
            ))}
          </div>
        );

      case 'video-watermark':
        return (
          <div className="o vwm">
            <b className="screen">&#9654;</b>
            <b className="orb">&copy;</b>
          </div>
        );

      case 'video-enhance':
        return (
          <div className="o hd">
            <b className="screen soft">&#9654;</b>
            <b className="screen sharp">HD</b>
          </div>
        );

      case 'video-trim':
        return (
          <div className="o trim">
            <b className="film">
              {Array.from({ length: 5 }, (_, i) => (
                <b key={i} className={`fr k${i}`} style={cssVar(i, i % 2, Math.floor(i / 2))} />
              ))}
            </b>
            <b className="hnd l" />
            <b className="hnd r" />
          </div>
        );

      case 'video-compress':
        return (
          <div className="o shrink cube">
            <b className="s s1">MP4</b>
            <b className="s s2">MP4</b>
            <b className="s s3">&#9654;</b>
            <b className="s s4">&#9654;</b>
            <b className="s s5" />
            <b className="s s6" />
          </div>
        );

      case 'passport-photo':
        return (
          <div className="o pass">
            {[0, 1, 2, 3].map((i) => (
              <b key={i} className={`id k${i}`} style={cssVar(i, i % 2, Math.floor(i / 2))}>
                <u />
              </b>
            ))}
          </div>
        );

      case 'quality-enhance':
        return (
          <div className="o zoom">
            {Array.from({ length: 9 }, (_, i) => (
              <b key={i} className={`px k${i}`} style={cssVar(i, i % 3, Math.floor(i / 3))} />
            ))}
            <b className="lens" />
          </div>
        );

      case 'bg-remove':
        return (
          <div className="o layers">
            <b className="bgc" />
            <b className="subj" />
          </div>
        );

      case 'bulk-bg-remove':
        return (
          <div className="o bulk">
            {[0, 1, 2].map((i) => (
              <b key={i} className={`lay k${i}`} style={cssVar(i, i % 2, Math.floor(i / 2))}>
                <u />
              </b>
            ))}
          </div>
        );

      case 'photo-batch':
        return (
          <div className="o belt">
            {[0, 1, 2, 3].map((i) => (
              <b key={i} className={`ph k${i}`} style={cssVar(i, i % 2, Math.floor(i / 2))}>
                <u />
                <s />
              </b>
            ))}
          </div>
        );

      case 'watermark-remove':
        return (
          <div className="o wipe">
            <b className="ph big">
              <u />
              <s />
            </b>
            <em className="mark">&copy;&copy;&copy;</em>
            <b className="glint" />
          </div>
        );

      case 'blur-redact':
        return (
          <div className="o redact">
            <b className="ph big">
              <u />
              <s />
            </b>
            <b className="bk k0" style={cssVar(0, 0, 0)} />
            <b className="bk k1" style={cssVar(1, 1, 0)} />
          </div>
        );

      case 'grid-collage':
        return (
          <div className="o quad">
            {[0, 1, 2, 3].map((i) => (
              <b key={i} className={`q k${i}`} style={cssVar(i, i % 2, Math.floor(i / 2))}>
                <u />
              </b>
            ))}
          </div>
        );

      case 'resize':
        return (
          <div className="o size">
            <b className="ph big">
              <u />
              <s />
            </b>
            <b className="arr">&#10530;</b>
          </div>
        );

      case 'convert':
        return (
          <div className="o orbit">
            <b className="chip" style={cssVar(0)}>
              JPG
            </b>
            <b className="chip" style={cssVar(1)}>
              PNG
            </b>
            <b className="chip" style={cssVar(2)}>
              WEBP
            </b>
          </div>
        );

      case 'crop':
        return (
          <div className="o crop">
            <b className="ph big">
              <u />
              <s />
            </b>
            <b className="frame" />
          </div>
        );

      case 'compress':
        return (
          <div className="o press">
            <b className="plate top" />
            <b className="ph mid">
              <u />
              <s />
            </b>
            <b className="plate bot" />
          </div>
        );

      case 'filters':
      default:
        return (
          <div className="o filt">
            {[0, 1, 2].map((i) => (
              <b key={i} className={`glass k${i}`} style={cssVar(i, i % 2, Math.floor(i / 2))} />
            ))}
          </div>
        );
    }
  };

  return (
    <span className="t3" aria-hidden="true">
      {renderScene()}
    </span>
  );
};
