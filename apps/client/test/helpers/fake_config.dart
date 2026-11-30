import 'package:tara_client/app/providers.dart';
import 'package:tara_client/core/api/client_models.dart';

/// Réglages de l'app avec le numéro du service client (lien « Urgent ? Appelez le service
/// client », « Appeler le service client » de la suppression du compte).
class _ConfigWithSupport extends AppConfigController {
  @override
  Future<AppConfig> build() async =>
      AppConfig.fromJson({...AppConfigController.fallback, 'supportPhone': '+237233420000'});
}

final supportPhoneConfig = appConfigProvider.overrideWith(_ConfigWithSupport.new);
