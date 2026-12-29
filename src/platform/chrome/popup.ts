/** Chrome popup: quick access (start/pause/step/status). Settings live in the overlay and options page. */
import type { ContentRequest, StatusReply } from './messages';
import { noteError, noteRejection } from '../../core/log/note';
import { renderStatus } from './popup-view';

const $ = (id: string) => document.getElementById(id)!;

async function send(type: ContentRequest['type']): Promise<StatusReply | null> {
  const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
  const tab = tabs[0];
  if (!tab?.id || !/^https:\/\/(www\.)?pokelike\.xyz\//.test(tab.url ?? '')) return null;
  try {
    return (await chrome.tabs.sendMessage(tab.id, { type })) as StatusReply;
  } catch (e) {
    noteError('popup:send', e); // content script not (yet) injected → shown as "not connected"
    return null;
  }
}

function show(s: StatusReply | null): void {
  const on = !!s;
  $('nogame').hidden = on;
  $('game').hidden = !on;
  if (s) renderStatus(document, s);
}

// every promise is handled: a rejection is noted instead of vanishing (R-199)
const sendAndShow = (type: Parameters<typeof send>[0]) => noteRejection(`popup:${type}`, send(type).then(show));
$('toggle').addEventListener('click', () => sendAndShow('pkbot:toggle'));
$('step').addEventListener('click', () => sendAndShow('pkbot:step'));
$('overlay').addEventListener('click', () => sendAndShow('pkbot:overlay'));
$('options').addEventListener('click', () => noteRejection('popup:options', chrome.runtime.openOptionsPage()));
$('open').addEventListener('click', () =>
  noteRejection('popup:open', chrome.tabs.create({ url: 'https://pokelike.xyz/' })),
);

sendAndShow('pkbot:status');
setInterval(() => sendAndShow('pkbot:status'), 1000);
