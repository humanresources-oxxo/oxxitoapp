import { registerRootComponent } from 'expo';

// First, before any style is created: dark mode and the iPhone text size.
import './src/theme/tema';
import './src/utils/escalaTexto';

import App from './App';

// registerRootComponent calls AppRegistry.registerComponent('main', () => App);
// It also ensures that whether you load the app in Expo Go or in a native build,
// the environment is set up appropriately
registerRootComponent(App);
