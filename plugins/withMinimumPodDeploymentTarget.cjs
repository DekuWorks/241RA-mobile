const fs = require('fs');
const path = require('path');
const { withDangerousMod } = require('expo/config-plugins');

const MARKER = '# withMinimumPodDeploymentTarget';

// Xcode on the EAS image rejects any target below iOS 15.0. Pods such as
// SDWebImage, Sentry, GoogleMaps and their resource bundles still declare
// older targets, so every pod target is raised in post_install.
function withMinimumPodDeploymentTarget(config, { deploymentTarget = '15.1' } = {}) {
  return withDangerousMod(config, [
    'ios',
    (cfg) => {
      const podfilePath = path.join(cfg.modRequest.platformProjectRoot, 'Podfile');
      let podfile = fs.readFileSync(podfilePath, 'utf8');
      if (podfile.includes(MARKER)) {
        return cfg;
      }

      const snippet = `
    ${MARKER}
    installer.pods_project.targets.each do |target|
      target.build_configurations.each do |build_config|
        current = build_config.build_settings['IPHONEOS_DEPLOYMENT_TARGET']
        if current.nil? || Gem::Version.new(current.to_s) < Gem::Version.new('${deploymentTarget}')
          build_config.build_settings['IPHONEOS_DEPLOYMENT_TARGET'] = '${deploymentTarget}'
        end
      end
    end
`;

      const rnHook = /react_native_post_install\([\s\S]*?\n\s*\)\n/;
      const hook = /post_install do \|installer\|\n/;
      if (rnHook.test(podfile)) {
        podfile = podfile.replace(rnHook, (match) => `${match}${snippet}`);
      } else if (hook.test(podfile)) {
        podfile = podfile.replace(hook, (match) => `${match}${snippet}`);
      } else {
        throw new Error('withMinimumPodDeploymentTarget: post_install block not found in Podfile');
      }
      fs.writeFileSync(podfilePath, podfile);
      return cfg;
    },
  ]);
}

module.exports = withMinimumPodDeploymentTarget;
