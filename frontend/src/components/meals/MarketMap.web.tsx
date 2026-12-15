import { MARKET_MAP_HEIGHT } from './marketMapHtml';

/** Web map: the same Leaflet document in an iframe (react-native-webview has no web build). */
export default function MarketMap({ html }: { html: string }) {
  return (
    <iframe
      title="Map of Quezon City markets"
      srcDoc={html}
      style={{ border: 0, width: '100%', height: MARKET_MAP_HEIGHT, display: 'block' }}
    />
  );
}
