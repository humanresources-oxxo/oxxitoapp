import { registerRootComponent } from 'expo';

// First: the system text size on iPhone scales the styles as they are created.
import './src/utils/escalaTexto';

import App from './App';

// registerRootComponent calls AppRegistry.registerComponent('main', () => App);
// It also ensures that whether you load the app in Expo Go or in a native build,
// the environment is set up appropriately
registerRootComponent(App);
