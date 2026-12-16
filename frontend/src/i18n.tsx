import { useEffect, useState } from "react";

export type Lang = "fr" | "en" | "ar";

/* ------------------------------------------------------------------ *
 *  DICTIONNAIRE : [français, anglais, arabe]
 *  Règle : le français doit être IDENTIQUE au texte écrit dans le code
 *  (mêmes accents, mêmes apostrophes ’). Pour ajouter une traduction,
 *  ajoutez simplement une ligne à la fin de EXTRA.
 * ------------------------------------------------------------------ */
const D: [string, string, string][] = [
  ["Accueil", "Home", "الرئيسية"], ["Explorer", "Explore", "استكشاف"], ["Mes trajets", "My trips", "رحلاتي"], ["Messages", "Messages", "الرسائل"], ["Réservations", "Bookings", "الحجوزات"],
  ["Proposer un trajet", "Offer a ride", "اقترح رحلة"], ["Trouver un trajet", "Find a ride", "ابحث عن رحلة"], ["Rechercher", "Search", "بحث"], ["Départ", "From", "المغادرة"], ["Destination", "To", "الوجهة"], ["Date", "Date", "التاريخ"], ["Passagers", "Passengers", "الركاب"],
  ["Au Maroc, chaque ville a son histoire.", "In Morocco, every city has its story.", "في المغرب، لكل مدينة حكايتها."], ["Écrivez la vôtre, ensemble.", "Write yours, together.", "اكتبوا حكايتكم معًا."],
  ["Supprimer tout", "Delete all", "حذف الكل"], ["sélectionné(s)", "selected", "محدد"], ["Supprimer les messages sélectionnés ?", "Delete the selected messages?", "حذف الرسائل المحددة؟"], ["Copié ✓", "Copied ✓", "تم النسخ ✓"],
  ["Les départs près de chez vous", "Rides leaving near you", "رحلات قريبة منك"], ["Sur la route aujourd’hui", "On the road today", "على الطريق اليوم"], ["Voir tous les trajets", "See all rides", "عرض كل الرحلات"], ["Explorer les régions", "Explore regions", "استكشف الجهات"],
  ["Voyagez l’esprit léger", "Travel with peace of mind", "سافر مطمئنا"], ["Profils vérifiés", "Verified profiles", "ملفات موثقة"], ["À propos", "About", "من نحن"], ["Sécurité", "Safety", "الأمان"], ["Aide", "Help", "المساعدة"], ["Conditions", "Terms", "الشروط"],
  ["Déconnexion", "Log out", "تسجيل الخروج"], ["Notifications", "Notifications", "الإشعارات"], ["Aucune notification", "No notifications", "لا توجد إشعارات"], ["Tout marquer comme lu", "Mark all as read", "تحديد الكل كمقروء"],
  ["Explorer le Maroc", "Explore Morocco", "استكشف المغرب"], ["Où souhaitez-vous aller ?", "Where do you want to go?", "إلى أين تريد الذهاب؟"], ["Demander à réserver", "Request to book", "اطلب الحجز"], ["Demande envoyée", "Request sent", "تم إرسال الطلب"],
  ["Modifier le profil", "Edit profile", "تعديل الملف"], ["Modifier", "Edit", "تعديل"], ["Profil vérifié", "Verified profile", "ملف موثق"], ["Mon véhicule", "My vehicle", "سيارتي"],
  ["Publier le trajet", "Publish ride", "نشر الرحلة"], ["Annuler", "Cancel", "إلغاء"], ["Enregistrer", "Save", "حفظ"], ["Supprimer", "Delete", "حذف"], ["Confirmer", "Accept", "قبول"], ["Refuser", "Decline", "رفض"],
  ["À venir", "Upcoming", "القادمة"], ["En attente", "Pending", "قيد الانتظار"], ["Terminés", "Completed", "المنتهية"], ["Annulés", "Cancelled", "الملغاة"], ["Aucune réservation pour le moment", "No bookings yet", "لا توجد حجوزات"],
  ["Votre communauté", "Your community", "مجتمعك"], ["Échangez avec vos conducteurs et passagers.", "Chat with your drivers and passengers.", "تواصل مع السائقين والركاب."], ["Le covoiturage qui rapproche le Maroc.", "Carpooling that brings Morocco closer.", "التنقل المشترك الذي يقرّب المغرب."],
  ["Votre prochain trajet commence ici", "Your next ride starts here", "رحلتك القادمة تبدأ هنا"], ["Aucun trajet trouvé", "No rides found", "لم يتم العثور على رحلات"], ["Carte des trajets", "Ride map", "خريطة الرحلات"], ["Ouvrir la carte", "Open the map", "افتح الخريطة"],
  ["Demandes de réservation", "Booking requests", "طلبات الحجز"],
  ["Désolé, je ne peux pas accepter votre demande pour ce trajet.", "Sorry, I can't accept your request for this ride.", "عذرا، لا أستطيع قبول طلبك لهذه الرحلة."],
  ["Départ : tous", "From: all", "المغادرة: الكل"], ["Arrivée : toutes", "To: all", "الوجهة: الكل"], ["Effacer ×", "Clear ×", "مسح ×"], ["Aucun trajet ne correspond.", "No ride matches.", "لا توجد رحلة مطابقة."],
];

const EXTRA: [string, string, string][] = [
  // ----- unités et divers -----
  ["MAD", "MAD", "درهم"], ["MAD ×", "MAD ×", "درهم ×"], ["MAD / pers.", "MAD / person", "درهم / للفرد"], ["Erreur", "Error", "خطأ"], ["Chargement…", "Loading…", "جارٍ التحميل…"], ["Réessayer", "Try again", "إعادة المحاولة"],
  ["Une erreur est survenue", "Something went wrong", "حدث خطأ ما"], ["Serveur injoignable. Vérifiez que les services sont démarrés.", "Server unreachable. Check that the services are running.", "تعذّر الوصول إلى الخادم. تحقق من تشغيل الخدمات."],
  // ----- accueil / carte -----
  ["Le Maroc à portée", "Morocco within reach", "المغرب في متناول"], ["de trajet.", "of a ride.", "رحلة واحدة."],
  ["Visualisez les départs disponibles autour de vous et explorez les itinéraires les plus actifs, de Tanger à Dakhla.", "See the rides available around you and explore the busiest routes, from Tangier to Dakhla.", "اطّلع على الرحلات المتاحة حولك واستكشف أكثر المسارات نشاطًا، من طنجة إلى الداخلة."],
  ["villes au départ", "departure cities", "مدن المغادرة"], ["départs disponibles", "rides available", "رحلات متاحة"], ["Départs disponibles", "Available rides", "الرحلات المتاحة"], ["Carte de démonstration", "Demo map", "خريطة توضيحية"],
  ["Des trajets simples et vérifiés entre toutes les villes du Royaume.", "Simple, friendly and verified rides between all the cities of the Kingdom.", "رحلات بسيطة وموثوقة بين جميع مدن المملكة."],
  ["trajets disponibles maintenant", "rides available now", "رحلات متاحة الآن"], ["Partout au Royaume", "Across the Kingdom", "في كل أنحاء المملكة"], ["Du nord au sud,", "From north to south,", "من الشمال إلى الجنوب،"], ["on avance ensemble.", "we move forward together.", "نمضي معًا."],
  ["Retrouvez des départs quotidiens dans les 12 régions du Maroc. Une communauté locale, une portée nationale.", "Find daily departures in all 12 regions of Morocco. A local community with national reach.", "ستجد رحلات يومية في جهات المغرب الاثنتي عشرة. مجتمع محلي بامتداد وطني."],
  ["La confiance à chaque kilomètre", "Trust at every kilometre", "الثقة في كل كيلومتر"], ["Des outils simples pour que chaque trajet soit une bonne expérience.", "Simple tools to make every ride a good experience.", "أدوات بسيطة لتكون كل رحلة تجربة جيدة."],
  ["Identité, téléphone et avis de la communauté pour mieux connaître votre conducteur.", "Identity, phone and community reviews to get to know your driver better.", "الهوية والهاتف وآراء المجتمع لتتعرّف أكثر على سائقك."],
  ["Échangez en toute simplicité", "Chat with ease", "تواصل بكل سهولة"], ["Discutez des détails du trajet directement dans une messagerie sécurisée.", "Discuss the ride details directly in a secure messaging space.", "ناقش تفاصيل الرحلة مباشرة في مراسلة آمنة."],
  ["Une communauté locale", "A local community", "مجتمع محلي"], ["Une plateforme pensée pour tous les citoyens, dans toutes les régions du Maroc.", "A platform designed for everyone, in every region of Morocco.", "منصة مصمّمة لجميع المواطنين في كل جهات المغرب."],
  ["© 2026 Rafiq Maroc", "© 2026 Rafiq Morocco", "© 2026 رفيق المغرب"], ["sur tout le Maroc", "across Morocco", "في كل المغرب"],
  ["Trouvez le trajet qui vous ressemble parmi les départs disponibles.", "Find the ride that suits you among the available departures.", "اعثر على الرحلة التي تناسبك بين الرحلات المتاحة."],
  ["régions", "regions", "جهات"], ["couvertes", "covered", "مغطاة"], ["Départ le plus tôt", "Earliest departure", "أقرب مغادرة"], ["Prix le plus bas", "Lowest price", "أقل سعر"],
  ["Essayez une autre ville, ou proposez ce trajet vous-même.", "Try another city, or offer this ride yourself.", "جرّب مدينة أخرى، أو اقترح هذه الرحلة بنفسك."],
  ["places restantes", "seats left", "مقاعد متبقية"], ["Arrivée", "Arrival", "الوصول"], ["Voir le profil", "View profile", "عرض الملف"], ["Vérifié", "Verified", "موثق"],
  ["Inverser départ et destination", "Swap departure and destination", "عكس المغادرة والوجهة"], ["Carte de démonstration du Maroc", "Demo map of Morocco", "خريطة توضيحية للمغرب"], ["Covoiturage sur la corniche de Casablanca", "Carpooling on the Casablanca corniche", "تنقل مشترك على كورنيش الدار البيضاء"],
  ["Menu", "Menu", "القائمة"], ["Fermer", "Close", "إغلاق"], ["Envoyer", "Send", "إرسال"],
  ["1 place", "1 seat", "مقعد واحد"], ["2 places", "2 seats", "مقعدان"], ["3 places", "3 seats", "3 مقاعد"], ["4 places", "4 seats", "4 مقاعد"],
  ["trajets", "rides", "رحلات"], ["Véhicule enregistré", "Vehicle registered", "المركبة مسجلة"],
  ["Annuler cette réservation ?", "Cancel this booking?", "هل تريد إلغاء هذا الحجز؟"], ["Ajoutez-le via Modifier le profil", "Add it via Edit profile", "أضفها عبر تعديل الملف"],
  ["Renault Clio · Blanc", "Renault Clio · White", "رونو كليو · أبيض"], ["Volkswagen Golf · Gris", "Volkswagen Golf · Grey", "فولكسفاغن غولف · رمادي"],
  // ----- profil -----
  ["Membre", "Member", "عضو"], ["Langues", "Languages", "اللغات"], ["Profession", "Job", "المهنة"], ["Confiance & sécurité", "Trust & safety", "الثقة والأمان"],
  ["Téléphone vérifié", "Phone verified", "الهاتف موثق"], ["Adresse e-mail confirmée", "Email address confirmed", "عنوان البريد الإلكتروني مؤكد"], ["Compte Google lié", "Google account linked", "حساب Google مرتبط"], ["E-mail vérifié", "Email verified", "البريد الإلكتروني موثق"],
  ["Membre rafiq.", "rafiq. member", "عضو في رفيق."], ["Membre depuis", "Member since", "عضو منذ"], ["Envoyer un message", "Send a message", "إرسال رسالة"],
  ["Téléphone (vérifié, non modifiable)", "Phone (verified, cannot be changed)", "الهاتف (موثق، غير قابل للتعديل)"], ["À propos de moi", "About me", "نبذة عني"], ["Photo de ma voiture", "Photo of my car", "صورة سيارتي"], ["Photo de la voiture", "Car photo", "صورة السيارة"],
  ["Changer ma photo", "Change my photo", "تغيير صورتي"], ["Retirer", "Remove", "إزالة"], ["Enregistrement…", "Saving…", "جارٍ الحفظ…"], ["Profil mis à jour ✓", "Profile updated ✓", "تم تحديث الملف ✓"],
  ["Ville", "City", "المدينة"], ["Véhicule", "Vehicle", "السيارة"],
  // ----- publier un trajet -----
  ["Lieu de départ", "Departure point", "مكان الانطلاق"], ["Lieu d’arrivée", "Arrival point", "مكان الوصول"], ["Heure de départ", "Departure time", "وقت المغادرة"], ["Prix par personne (MAD)", "Price per person (MAD)", "السعر للفرد (درهم)"], ["Places disponibles", "Seats available", "المقاعد المتاحة"],
  ["Gare, quartier…", "Station, neighbourhood…", "المحطة، الحي…"], ["Centre-ville…", "City centre…", "وسط المدينة…"], ["Publication…", "Publishing…", "جارٍ النشر…"], ["Créer un trajet", "Create a ride", "إنشاء رحلة"],
  ["Le départ et la destination doivent être différents.", "Departure and destination must be different.", "يجب أن تكون نقطة المغادرة مختلفة عن الوجهة."], ["Choisissez une date complète.", "Choose a complete date.", "اختر تاريخًا كاملًا."],
  ["La date et l’heure de départ doivent être dans le futur.", "The departure date and time must be in the future.", "يجب أن يكون تاريخ ووقت المغادرة في المستقبل."],
  ["Jour", "Day", "اليوم"], ["Mois", "Month", "الشهر"], ["Année", "Year", "السنة"],
  ["janvier", "January", "يناير"], ["février", "February", "فبراير"], ["mars", "March", "مارس"], ["avril", "April", "أبريل"], ["mai", "May", "ماي"], ["juin", "June", "يونيو"],
  ["juillet", "July", "يوليوز"], ["août", "August", "غشت"], ["septembre", "September", "شتنبر"], ["octobre", "October", "أكتوبر"], ["novembre", "November", "نونبر"], ["décembre", "December", "دجنبر"],
  ["Aujourd’hui", "Today", "اليوم"], ["Demain", "Tomorrow", "غدًا"],
  // ----- messages, réservations, espace conducteur -----
  ["Aucune conversation", "No conversations", "لا توجد محادثات"], ["Une conversation s’ouvre dès qu’une demande de réservation est envoyée.", "A conversation opens as soon as a booking request is sent.", "تُفتح محادثة بمجرد إرسال طلب حجز."],
  ["Écrire un message…", "Write a message…", "اكتب رسالة…"], ["C’est votre trajet : vous ne pouvez pas le réserver.", "This is your ride: you cannot book it.", "هذه رحلتك: لا يمكنك حجزها."],
  ["Places", "Seats", "المقاعد"], ["Le conducteur doit confirmer votre demande ; vous serez notifié.", "The driver must confirm your request; you will be notified.", "يجب أن يؤكد السائق طلبك، وسيصلك إشعار."],
  ["Demande envoyée — en attente du conducteur", "Request sent — waiting for the driver", "تم إرسال الطلب — في انتظار السائق"], ["Réservation confirmée", "Booking confirmed", "تم تأكيد الحجز"],
  ["Espace conducteur", "Driver area", "فضاء السائق"], ["Publiez, gérez et retrouvez tous vos départs.", "Publish, manage and find all your departures.", "انشر وأدر وتابع جميع رحلاتك."], ["Réservations reçues", "Bookings received", "الحجوزات المستلمة"],
  ["Partagez votre route avec des passagers qui vont dans la même direction.", "Share your route with passengers going the same way.", "شارك طريقك مع ركاب يسلكون الاتجاه نفسه."], ["Vos voyages", "Your trips", "رحلاتك"], ["Mes réservations", "My bookings", "حجوزاتي"],
  ["Suivez vos demandes et vos prochains départs.", "Track your requests and your upcoming departures.", "تابع طلباتك ورحلاتك القادمة."], ["Trouvez un trajet et envoyez votre demande en quelques secondes.", "Find a ride and send your request in seconds.", "ابحث عن رحلة وأرسل طلبك في ثوانٍ."],
  ["Explorer les trajets", "Explore rides", "استكشف الرحلات"], ["Passager", "Passenger", "راكب"],
  ["Confirmée", "Confirmed", "مؤكدة"], ["Refusée", "Declined", "مرفوضة"], ["Refusées", "Declined", "المرفوضة"], ["Annuler la réservation", "Cancel booking", "إلغاء الحجز"],
  ["Supprimer ce trajet ? Les réservations seront annulées et les passagers prévenus.", "Delete this ride? Bookings will be cancelled and passengers notified.", "حذف هذه الرحلة؟ ستُلغى الحجوزات ويُبلَّغ الركاب."],
  ["Demande envoyée au conducteur ✓", "Request sent to the driver ✓", "تم إرسال الطلب إلى السائق ✓"], ["Réservation confirmée ✓", "Booking confirmed ✓", "تم تأكيد الحجز ✓"], ["Demande refusée", "Request declined", "تم رفض الطلب"],
  ["Réservation annulée", "Booking cancelled", "تم إلغاء الحجز"], ["Trajet publié ✓", "Ride published ✓", "تم نشر الرحلة ✓"], ["Trajet supprimé", "Ride deleted", "تم حذف الرحلة"],
  // ----- menus d'information -----
  ["rafiq. est une plateforme de covoiturage pensée pour tous les citoyens, dans les 12 régions du Maroc.", "rafiq. is a carpooling platform designed for everyone, in all 12 regions of Morocco.", "رفيق. منصة للتنقل المشترك مصمّمة لجميع المواطنين في جهات المغرب الاثنتي عشرة."],
  ["Notre mission : rendre les déplacements plus simples, moins chers et plus humains.", "Our mission: make travel simpler, cheaper and more human.", "مهمتنا: جعل التنقل أبسط وأقل كلفة وأكثر إنسانية."],
  ["Chaque profil peut être vérifié : e-mail et téléphone sont confirmés par code à l’inscription.", "Every profile can be verified: email and phone are confirmed by code at sign-up.", "يمكن توثيق كل ملف: يتم تأكيد البريد الإلكتروني والهاتف برمز عند التسجيل."],
  ["Échangez uniquement via la messagerie rafiq.", "Only chat through the rafiq. messaging.", "تواصل فقط عبر مراسلة رفيق."], ["En cas de problème, utilisez la rubrique Aide.", "If there is a problem, use the Help section.", "في حال وجود مشكلة، استخدم قسم المساعدة."],
  ["Comment réserver ? Ouvrez un trajet, choisissez le nombre de places puis « Envoyer la demande » : le prix est celui fixé par le conducteur, qui confirme ou refuse.", "How do I book? Open a ride, choose the number of seats then “Send the request”: the price is the one set by the driver, who accepts or declines.", "كيف أحجز؟ افتح رحلة، اختر عدد المقاعد ثم «إرسال الطلب»: السعر هو الذي حدّده السائق، وهو من يقبل أو يرفض."],
  ["Comment proposer un trajet ? Cliquez sur « Proposer un trajet » et remplissez le formulaire.", "How do I offer a ride? Click “Offer a ride” and fill in the form.", "كيف أقترح رحلة؟ اضغط على «اقترح رحلة» واملأ النموذج."],
  ["Comment annuler ? Allez dans Réservations puis « Annuler ».", "How do I cancel? Go to Bookings then “Cancel”.", "كيف ألغي؟ اذهب إلى الحجوزات ثم «إلغاء»."], ["Contact : support@rafiq.ma", "Contact: support@rafiq.ma", "للتواصل: support@rafiq.ma"],
  ["En utilisant rafiq., vous acceptez de fournir des informations exactes et de respecter les autres membres.", "By using rafiq., you agree to provide accurate information and to respect other members.", "باستخدامك رفيق.، فإنك توافق على تقديم معلومات صحيحة واحترام باقي الأعضاء."],
  ["Le partage de frais ne doit pas dépasser le coût réel du trajet.", "Cost sharing must not exceed the real cost of the ride.", "يجب ألا يتجاوز تقاسم التكاليف الكلفة الفعلية للرحلة."],
  // ----- connexion / inscription -----
  ["Compte", "Account", "الحساب"], ["Identité", "Identity", "الهوية"], ["Téléphone", "Phone", "الهاتف"], ["E-mail", "Email", "البريد الإلكتروني"], ["Profil", "Profile", "الملف"], ["Validation", "Confirmation", "التأكيد"],
  ["Bon retour parmi nous", "Welcome back", "مرحبًا بعودتك"], ["Connectez-vous pour trouver ou proposer un trajet.", "Log in to find or offer a ride.", "سجّل الدخول للبحث عن رحلة أو اقتراحها."],
  ["Mot de passe", "Password", "كلمة المرور"], ["Confirmer le mot de passe", "Confirm password", "تأكيد كلمة المرور"], ["Se connecter", "Log in", "تسجيل الدخول"], ["Patientez…", "Please wait…", "يرجى الانتظار…"],
  ["Pas encore de compte ?", "No account yet?", "ليس لديك حساب بعد؟"], ["S’inscrire", "Sign up", "إنشاء حساب"], ["Déjà inscrit ?", "Already registered?", "لديك حساب؟"], ["ou", "or", "أو"],
  ["Créez votre compte", "Create your account", "أنشئ حسابك"], ["Qui êtes-vous ?", "Who are you?", "من أنت؟"], ["Prénom", "First name", "الاسم الشخصي"], ["Nom", "Last name", "الاسم العائلي"], ["Date de naissance", "Date of birth", "تاريخ الميلاد"],
  ["Genre", "Gender", "الجنس"], ["Choisir", "Choose", "اختر"], ["Femme", "Woman", "أنثى"], ["Homme", "Man", "ذكر"],
  ["Vérifiez votre téléphone", "Verify your phone", "تحقق من هاتفك"], ["Un numéro vérifié rassure les autres membres.", "A verified number reassures other members.", "الرقم الموثق يطمئن الأعضاء الآخرين."], ["Numéro marocain", "Moroccan number", "رقم مغربي"],
  ["Format attendu : +212 6… ou 06…", "Expected format: +212 6… or 06…", "الصيغة المطلوبة: ‎+212 6… أو 06…"], ["Confirmez votre e-mail", "Confirm your email", "أكّد بريدك الإلكتروني"], ["E-mail confirmé via Google", "Email confirmed via Google", "تم تأكيد البريد عبر Google"],
  ["Votre profil", "Your profile", "ملفك الشخصي"], ["Je souhaite", "I want to", "أرغب في"], ["Voyager comme passager", "Travel as a passenger", "السفر كراكب"], ["Conduire et proposer des trajets", "Drive and offer rides", "القيادة واقتراح الرحلات"], ["Les deux", "Both", "الاثنان معًا"],
  ["Ajouter une photo de profil", "Add a profile photo", "إضافة صورة شخصية"], ["À propos de vous (facultatif)", "About you (optional)", "نبذة عنك (اختياري)"], ["Dernière étape", "Last step", "الخطوة الأخيرة"], ["Téléphone et e-mail vérifiés ✓", "Phone and email verified ✓", "الهاتف والبريد موثقان ✓"],
  ["J’accepte les conditions d’utilisation", "I accept the terms of use", "أوافق على شروط الاستخدام"], ["Je m’engage à respecter la charte de sécurité et de respect", "I agree to follow the safety and respect charter", "ألتزم باحترام ميثاق الأمان والاحترام"],
  ["Retour", "Back", "رجوع"], ["Continuer", "Continue", "متابعة"], ["Créer mon compte", "Create my account", "إنشاء حسابي"], ["Création…", "Creating…", "جارٍ الإنشاء…"], ["Vérifier", "Verify", "تحقق"], ["Renvoyer le code", "Resend code", "إعادة إرسال الرمز"], ["Envoi…", "Sending…", "جارٍ الإرسال…"],
  ["par SMS", "by SMS", "عبر الرسائل النصية"], ["par e-mail", "by email", "عبر البريد الإلكتروني"], ["Mode développement : aucun message réel envoyé. Votre code est", "Development mode: no real message sent. Your code is", "وضع التطوير: لم تُرسل أي رسالة فعلية. رمزك هو"],
  ["Code à 6 chiffres", "6-digit code", "رمز من 6 أرقام"], ["vous@exemple.ma", "you@example.ma", "you@example.ma"],
  ["Mot de passe trop faible : 8 caractères, une majuscule et un chiffre au minimum.", "Password too weak: at least 8 characters, one capital letter and one digit.", "كلمة المرور ضعيفة: 8 أحرف على الأقل مع حرف كبير ورقم."],
  ["Les mots de passe ne correspondent pas.", "Passwords do not match.", "كلمتا المرور غير متطابقتين."], ["Vous devez avoir au moins 18 ans pour utiliser rafiq.", "You must be at least 18 to use rafiq.", "يجب أن يكون عمرك 18 سنة على الأقل لاستخدام رفيق."],
  ["Vérifiez votre numéro de téléphone pour continuer.", "Verify your phone number to continue.", "تحقق من رقم هاتفك للمتابعة."], ["Vérifiez votre adresse e-mail pour continuer.", "Verify your email address to continue.", "تحقق من بريدك الإلكتروني للمتابعة."],
  ["Indiquez votre véhicule pour proposer des trajets.", "Enter your vehicle to offer rides.", "أدخل مركبتك لتتمكن من اقتراح الرحلات."], ["Veuillez accepter les conditions et la charte de sécurité.", "Please accept the terms and the safety charter.", "يرجى قبول الشروط وميثاق الأمان."],
  // ----- messages renvoyés par les services (serveur) -----
  ["email ou mot de passe incorrect", "incorrect email or password", "البريد الإلكتروني أو كلمة المرور غير صحيحة"], ["code incorrect", "incorrect code", "الرمز غير صحيح"], ["code expiré, redemandez-en un", "code expired, request a new one", "انتهت صلاحية الرمز، اطلب رمزًا جديدًا"],
  ["attendez 30 secondes avant de redemander un code", "wait 30 seconds before requesting a new code", "انتظر 30 ثانية قبل طلب رمز جديد"], ["e-mail invalide", "invalid email", "بريد إلكتروني غير صالح"], ["e-mail et téléphone doivent être vérifiés", "email and phone must be verified", "يجب توثيق البريد الإلكتروني والهاتف"],
  ["numéro marocain invalide (+212 6…)", "invalid Moroccan number (+212 6…)", "رقم مغربي غير صالح (+212 6…)"], ["mot de passe : 8 caractères, une majuscule et un chiffre", "password: 8 characters, one capital letter and one digit", "كلمة المرور: 8 أحرف مع حرف كبير ورقم"],
  ["nom trop court", "name too short", "الاسم قصير جدًا"], ["date de naissance invalide", "invalid date of birth", "تاريخ ميلاد غير صالح"], ["vous devez avoir au moins 18 ans", "you must be at least 18", "يجب أن يكون عمرك 18 سنة على الأقل"],
  ["date de départ inexistante", "departure date does not exist", "تاريخ المغادرة غير موجود"], ["la date de départ doit être dans le futur", "the departure date must be in the future", "يجب أن يكون تاريخ المغادرة في المستقبل"],
  ["le départ et la destination doivent être différents", "departure and destination must be different", "يجب أن تكون نقطة المغادرة مختلفة عن الوجهة"], ["vous avez déjà une réservation pour ce trajet", "you already have a booking for this ride", "لديك بالفعل حجز لهذه الرحلة"],
  ["vous ne pouvez pas réserver votre propre trajet", "you cannot book your own ride", "لا يمكنك حجز رحلتك الخاصة"], ["plus assez de places sur ce trajet", "not enough seats left on this ride", "لا توجد مقاعد كافية في هذه الرحلة"],
  ["plus assez de places pour confirmer cette demande", "not enough seats left to confirm this request", "لا توجد مقاعد كافية لتأكيد هذا الطلب"], ["trajet introuvable", "ride not found", "الرحلة غير موجودة"], ["réservation introuvable", "booking not found", "الحجز غير موجود"],
  ["demande introuvable ou déjà traitée", "request not found or already processed", "الطلب غير موجود أو تمت معالجته"], ["membre introuvable", "member not found", "العضو غير موجود"], ["utilisateur introuvable", "user not found", "المستخدم غير موجود"], ["conversation introuvable", "conversation not found", "المحادثة غير موجودة"],
  ["message vide", "empty message", "رسالة فارغة"], ["destinataire invalide", "invalid recipient", "مستلم غير صالح"], ["interdit", "forbidden", "غير مسموح"], ["jeton invalide", "invalid token", "رمز الدخول غير صالح"], ["token manquant ou invalide", "missing or invalid token", "رمز الدخول مفقود أو غير صالح"],
  ["service trajets indisponible", "rides service unavailable", "خدمة الرحلات غير متاحة"], ["rien à modifier", "nothing to change", "لا شيء للتعديل"], ["connexion Google refusée", "Google sign-in refused", "تم رفض الدخول عبر Google"],
  ["champs obligatoires : from_city, to_city, departure_time, price, seats", "required fields: from_city, to_city, departure_time, price, seats", "حقول إلزامية: from_city, to_city, departure_time, price, seats"], ["price > 0 et seats entre 1 et 8", "price > 0 and seats between 1 and 8", "السعر > 0 وعدد المقاعد بين 1 و8"],
  // ----- villes, régions, gares -----
  ["Aéroports et grandes gares", "Airports and main stations", "المطارات والمحطات الكبرى"], ["Aéroport Mohammed V", "Mohammed V Airport", "مطار محمد الخامس"], ["Aéroport Marrakech-Ménara", "Marrakech-Menara Airport", "مطار مراكش المنارة"], ["Aéroport Agadir-Al Massira", "Agadir-Al Massira Airport", "مطار أكادير المسيرة"],
  ["Aéroport Fès-Saïss", "Fez-Saiss Airport", "مطار فاس سايس"], ["Aéroport Tanger-Ibn Battouta", "Tangier-Ibn Battouta Airport", "مطار طنجة ابن بطوطة"], ["Gare Casa Voyageurs", "Casa Voyageurs Station", "محطة الدار البيضاء المسافرين"], ["Gare Rabat Agdal", "Rabat Agdal Station", "محطة الرباط أكدال"],
  ["Gare Marrakech", "Marrakech Station", "محطة مراكش"], ["Gare Tanger Ville", "Tangier Ville Station", "محطة طنجة المدينة"], ["Gare Kénitra", "Kenitra Station", "محطة القنيطرة"],
  ["Casablanca–Settat", "Casablanca–Settat", "الدار البيضاء–سطات"], ["Rabat–Salé–Kénitra", "Rabat–Salé–Kénitra", "الرباط–سلا–القنيطرة"], ["Marrakech–Safi", "Marrakech–Safi", "مراكش–آسفي"], ["Fès–Meknès", "Fez–Meknes", "فاس–مكناس"], ["Tanger–Tétouan–Al Hoceïma", "Tangier–Tetouan–Al Hoceima", "طنجة–تطوان–الحسيمة"],
  ["Souss–Massa", "Souss–Massa", "سوس–ماسة"], ["L'Oriental", "The Oriental", "الجهة الشرقية"], ["Béni Mellal–Khénifra", "Beni Mellal–Khenifra", "بني ملال–خنيفرة"], ["Drâa–Tafilalet", "Draa–Tafilalet", "درعة–تافيلالت"], ["Guelmim–Oued Noun", "Guelmim–Oued Noun", "كلميم–واد نون"],
  ["Laâyoune–Sakia El Hamra", "Laayoune–Sakia El Hamra", "العيون–الساقية الحمراء"], ["Dakhla–Oued Ed-Dahab", "Dakhla–Oued Ed-Dahab", "الداخلة–وادي الذهب"],
  ["Casablanca", "Casablanca", "الدار البيضاء"], ["Mohammédia", "Mohammedia", "المحمدية"], ["Aïn Harrouda", "Ain Harrouda", "عين حرودة"], ["Benslimane", "Benslimane", "بنسليمان"], ["Berrechid", "Berrechid", "برشيد"], ["Bouskoura", "Bouskoura", "بوسكورة"], ["Dar Bouazza", "Dar Bouazza", "دار بوعزة"],
  ["El Jadida", "El Jadida", "الجديدة"], ["Médiouna", "Mediouna", "مديونة"], ["Nouaceur", "Nouaceur", "النواصر"], ["Settat", "Settat", "سطات"], ["Sidi Bennour", "Sidi Bennour", "سيدي بنور"],
  ["Rabat", "Rabat", "الرباط"], ["Salé", "Sale", "سلا"], ["Témara", "Temara", "تمارة"], ["Skhirat", "Skhirat", "الصخيرات"], ["Kénitra", "Kenitra", "القنيطرة"], ["Sidi Kacem", "Sidi Kacem", "سيدي قاسم"], ["Sidi Slimane", "Sidi Slimane", "سيدي سليمان"], ["Khémisset", "Khemisset", "الخميسات"], ["Tiflet", "Tiflet", "تيفلت"],
  ["Marrakech", "Marrakech", "مراكش"], ["Safi", "Safi", "آسفي"], ["Essaouira", "Essaouira", "الصويرة"], ["El Kelâa des Sraghna", "El Kelaa Sraghna", "قلعة السراغنة"], ["Ben Guerir", "Ben Guerir", "بنجرير"], ["Chichaoua", "Chichaoua", "شيشاوة"], ["Youssoufia", "Youssoufia", "اليوسفية"],
  ["Fès", "Fez", "فاس"], ["Meknès", "Meknes", "مكناس"], ["Ifrane", "Ifrane", "إفران"], ["Azrou", "Azrou", "أزرو"], ["Sefrou", "Sefrou", "صفرو"], ["Taza", "Taza", "تازة"], ["El Hajeb", "El Hajeb", "الحاجب"], ["Boulemane", "Boulemane", "بولمان"], ["Taounate", "Taounate", "تاونات"],
  ["Tanger", "Tangier", "طنجة"], ["Tétouan", "Tetouan", "تطوان"], ["Al Hoceïma", "Al Hoceima", "الحسيمة"], ["Chefchaouen", "Chefchaouen", "شفشاون"], ["Larache", "Larache", "العرائش"], ["Asilah", "Asilah", "أصيلة"], ["Ksar El Kébir", "Ksar El Kebir", "القصر الكبير"], ["Fnideq", "Fnideq", "الفنيدق"], ["M'diq", "M'diq", "المضيق"],
  ["Agadir", "Agadir", "أكادير"], ["Inezgane", "Inezgane", "إنزكان"], ["Aït Melloul", "Ait Melloul", "آيت ملول"], ["Taroudant", "Taroudant", "تارودانت"], ["Tiznit", "Tiznit", "تزنيت"], ["Tata", "Tata", "طاطا"], ["Biougra", "Biougra", "بيوكرى"],
  ["Oujda", "Oujda", "وجدة"], ["Nador", "Nador", "الناظور"], ["Berkane", "Berkane", "بركان"], ["Taourirt", "Taourirt", "تاوريرت"], ["Jerada", "Jerada", "جرادة"], ["Driouch", "Driouch", "الدريوش"], ["Saïdia", "Saidia", "السعيدية"], ["Guercif", "Guercif", "جرسيف"],
  ["Béni Mellal", "Beni Mellal", "بني ملال"], ["Khénifra", "Khenifra", "خنيفرة"], ["Khouribga", "Khouribga", "خريبكة"], ["Fquih Ben Salah", "Fquih Ben Salah", "الفقيه بن صالح"], ["Azilal", "Azilal", "أزيلال"], ["Oued Zem", "Oued Zem", "وادي زم"],
  ["Errachidia", "Errachidia", "الرشيدية"], ["Ouarzazate", "Ouarzazate", "ورزازات"], ["Zagora", "Zagora", "زاكورة"], ["Tinghir", "Tinghir", "تنغير"], ["Midelt", "Midelt", "ميدلت"], ["Merzouga", "Merzouga", "مرزوكة"],
  ["Guelmim", "Guelmim", "كلميم"], ["Sidi Ifni", "Sidi Ifni", "سيدي إفني"], ["Tan-Tan", "Tan-Tan", "طانطان"], ["Assa", "Assa", "أسا"], ["Laâyoune", "Laayoune", "العيون"], ["Boujdour", "Boujdour", "بوجدور"], ["Tarfaya", "Tarfaya", "طرفاية"], ["Es-Semara", "Es-Semara", "السمارة"], ["Dakhla", "Dakhla", "الداخلة"], ["Aousserd", "Aousserd", "أوسرد"],
  ["Heure", "Hour", "الساعة"], ["Minutes", "Minutes", "الدقائق"],
  ["Retirer le filtre", "Remove filter", "إزالة التصفية"],
  ["Maroc", "Morocco", "المغرب"],
  ["Détails de la réservation", "Booking details", "تفاصيل الحجز"], ["Prix par personne", "Price per person", "السعر للفرد"], ["Réservation n°", "Booking no.", "رقم الحجز"],
  ["Trajet introuvable : il a peut-être été supprimé par le conducteur.", "Ride not found: the driver may have deleted it.", "الرحلة غير موجودة: ربما حذفها السائق."], ["Véhicule non précisé", "Vehicle not specified", "المركبة غير محددة"],
  ["Annulée", "Cancelled", "ملغاة"], ["Annulées", "Cancelled", "الملغاة"], ["Confirmées", "Confirmed", "المؤكدة"], ["Refusées / annulées", "Declined / cancelled", "المرفوضة / الملغاة"],
  ["Passagers du trajet", "Passengers on this ride", "ركاب الرحلة"], ["Aucun passager pour le moment.", "No passengers yet.", "لا يوجد ركاب حاليًا."],
  ["restantes", "left", "متبقية"],
    ["Mot de passe oublié ?", "Forgot password?", "هل نسيت كلمة المرور؟"],
  ["Saisissez l’e-mail de votre compte : nous vous enverrons un code pour choisir un nouveau mot de passe.", "Enter your account e-mail: we will send you a code to choose a new password.", "أدخل البريد الإلكتروني لحسابك: سنرسل لك رمزًا لاختيار كلمة مرور جديدة."],
  ["Envoyer le code", "Send code", "إرسال الرمز"],
  ["Envoi…", "Sending…", "جارٍ الإرسال…"],
  ["Si un compte existe avec cet e-mail, un code vient d’être envoyé.", "If an account exists with this e-mail, a code has just been sent.", "إذا كان هناك حساب بهذا البريد، فقد تم إرسال رمز."],
  ["Nouveau mot de passe", "New password", "كلمة مرور جديدة"],
  ["Confirmer le nouveau mot de passe", "Confirm new password", "تأكيد كلمة المرور الجديدة"],
  ["Changer le mot de passe", "Change password", "تغيير كلمة المرور"],
  ["Retour à la connexion", "Back to log in", "العودة إلى تسجيل الدخول"],
  ["Mot de passe modifié. Vous pouvez vous connecter.", "Password changed. You can now log in.", "تم تغيير كلمة المرور. يمكنك تسجيل الدخول."],
  ["Copier", "Copy", "نسخ"], ["Supprimer", "Delete", "حذف"], ["Annuler", "Cancel", "إلغاء"], ["Sélectionner", "Select", "تحديد"],
  ["Supprimer pour moi", "Delete for me", "حذف عندي"], ["Supprimer pour tout le monde", "Delete for everyone", "حذف للجميع"],
  ["Supprimer le message ?", "Delete message?", "حذف الرسالة؟"], ["Effacer le contenu", "Clear chat", "مسح المحتوى"],
  ["Supprimer la discussion", "Delete chat", "حذف المحادثة"], ["Ce message a été supprimé", "This message was deleted", "تم حذف هذه الرسالة"],
  ["Message supprimé", "Message deleted", "رسالة محذوفة"],
  ["Effacer tous les messages de cette discussion pour vous ?", "Clear all messages in this chat for you?", "مسح جميع رسائل هذه المحادثة عندك؟"],
  ["Un conducteur ne peut pas redevenir passager.", "A driver cannot become a passenger again.", "لا يمكن للسائق أن يصبح راكبا من جديد."],
];

const T: Record<string, { en: string; ar: string }> = {};
[...D, ...EXTRA].forEach(([f, en, ar]) => (T[f] = { en, ar }));

/* ------------------------------------------------------------------ *
 *  Pluriels : pl(3, "place") → "3 places" ; pl(2, "départ disponible") → "2 départs disponibles"
 *  Le texte est écrit en un seul morceau pour pouvoir être traduit ensuite.
 * ------------------------------------------------------------------ */
export const pl = (n: number, word: string) => {
  const l = readLang(), u = UNITS[word];
  if (u && l === "en") return `${n} ${n > 1 ? u[1] : u[0]}`;
  if (u && l === "ar") return `${n} ${u[2]}`;
  return `${n} ${n > 1 ? word.replace(/(\S+)/g, "$1s") : word}`;
};

const UNITS: Record<string, [string, string, string]> = { // singulier FR → [anglais sing., anglais plur., arabe]
  "place": ["seat", "seats", "مقعد"], "trajet": ["ride", "rides", "رحلة"], "passager": ["passenger", "passengers", "راكب"],
  "réservation": ["booking", "bookings", "حجز"], "départ disponible": ["ride available", "rides available", "رحلة متاحة"], "départ": ["departure", "departures", "مغادرة"],
};
const M_LONG = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];
const M_SHORT = ["janv", "févr", "mars", "avr", "mai", "juin", "juil", "août", "sept", "oct", "nov", "déc"];
const M_EN = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const M_AR = ["يناير", "فبراير", "مارس", "أبريل", "ماي", "يونيو", "يوليوز", "غشت", "شتنبر", "أكتوبر", "نونبر", "دجنبر"];
const DAYS = ["lun", "mar", "mer", "jeu", "ven", "sam", "dim"];
const D_EN = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const D_AR = ["الاثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت", "الأحد"];

/** Traduit un texte « construit » (nombres, dates) qui ne peut pas figurer tel quel dans le dictionnaire. */
function rule(t: string, lang: "en" | "ar"): string | null {
  const en = lang === "en";
  // « 3 places », « 2 départs disponibles »…
  let m = /^(\d+) (.+)$/.exec(t);
  if (m) {
    const n = Number(m[1]);
    const u = UNITS[m[2].split(" ").map(w => w.replace(/s$/, "")).join(" ")];
    if (u) return en ? `${n} ${n > 1 ? u[1] : u[0]}` : `${n} ${u[2]}`;
  }
  m = /^(\d+) trajet\(s\) au départ de (.+)$/.exec(t);
  if (m) { const c = T[m[2]]?.[lang] ?? m[2]; return en ? `${m[1]} ride(s) from ${c}` : `${m[1]} رحلة من ${c}`; }
  m = /^Envoyer la demande · (\d+) MAD$/.exec(t);
  if (m) return en ? `Send request · ${m[1]} MAD` : `إرسال الطلب · ${m[1]} درهم`;
  m = /^Profil de (.+)$/.exec(t);
  if (m) return en ? `Profile of ${m[1]}` : `ملف ${m[1]}`;
  m = /^(.+) pour le trajet (.+) vers (.+)$/.exec(t);
  if (m) { const c = (x: string) => T[x]?.[lang] ?? x; return en ? `${m[1]} for the ride ${c(m[2])} to ${c(m[3])}` : `${m[1]} للرحلة ${c(m[2])} ← ${c(m[3])}`; }
  m = /^Trajet n°(\d+)$/.exec(t);
  if (m) return en ? `Ride #${m[1]}` : `الرحلة رقم ${m[1]}`;
    // notifications et messages automatiques (le serveur les écrit en français)
  const city = (x: string) => T[x]?.[lang] ?? x;
  const R = "( \\([^()]+ → [^()]+\\))?";
  const route = (r?: string) => { const q = r && /^ \((.+) → (.+)\)$/.exec(r); return q ? ` (${city(q[1])} ${en ? "→" : "←"} ${city(q[2])})` : ""; };
  const who = (x: string) => x === "Le conducteur" ? (en ? "The driver" : "السائق") : x === "Un passager" ? (en ? "A passenger" : "راكب") : x;
  m = new RegExp(`^(.+) demande à réserver votre trajet${R}(?: — (\\d+) place\\(s\\)(, aller-retour)?)?$`).exec(t);
  if (m) { const rt = m[4] ? (en ? ", round trip" : "، ذهاب وإياب") : ""; const sp = m[3] ? (en ? ` — ${m[3]} seat(s)${rt}` : ` — ${m[3]} مقعد${rt}`) : ""; return en ? `${m[1]} wants to book your ride${route(m[2])}${sp}` : `${m[1]} يطلب حجز رحلتك${route(m[2])}${sp}`; }
  m = new RegExp(`^Votre demande est envoyée, le conducteur doit la confirmer${R}$`).exec(t);
  if (m) return en ? `Your request has been sent, the driver must confirm it${route(m[1])}` : `تم إرسال طلبك، يجب على السائق تأكيده${route(m[1])}`;
  m = new RegExp(`^(.+) a confirmé votre réservation${R}$`).exec(t);
  if (m) return en ? `${who(m[1])} confirmed your booking${route(m[2])}` : `${who(m[1])} أكّد حجزك${route(m[2])}`;
  m = new RegExp(`^Salam ! Votre réservation est confirmée${R}\\. À bientôt\\.$`).exec(t);
  if (m) return en ? `Salam! Your booking is confirmed${route(m[1])}. See you soon.` : `سلام! تم تأكيد حجزك${route(m[1])}. إلى اللقاء.`;
  m = new RegExp(`^(.+) a refusé votre demande${R}$`).exec(t);
  if (m) return en ? `${who(m[1])} declined your request${route(m[2])}` : `${who(m[1])} رفض طلبك${route(m[2])}`;
  m = new RegExp(`^(.+) a annulé sa réservation${R}$`).exec(t);
  if (m) return en ? `${who(m[1])} cancelled their booking${route(m[2])}` : `${who(m[1])} ألغى حجزه${route(m[2])}`;
  m = new RegExp(`^Le conducteur a annulé le trajet${R} : votre réservation est annulée$`).exec(t);
  if (m) return en ? `The driver cancelled the ride${route(m[1])}: your booking is cancelled` : `ألغى السائق الرحلة${route(m[1])}: تم إلغاء حجزك`;// dates françaises : « lun. 14 décembre », « 6 déc., 14:30 »
  m = /^(?:(.+), )?Maroc · Membre depuis (\d{4})$/.exec(t);
  if (m) { const c = m[1] ? `${city(m[1])}${en ? ", " : "، "}` : ""; return en ? `${c}Morocco · Member since ${m[2]}` : `${c}المغرب · عضو منذ ${m[2]}`; }
  m = /^(?:([a-zé]{3})\.? )?(\d{1,2}) ([a-zéû]+)\.?,?( \d{1,2}:\d{2})?$/.exec(t);
  if (m) {
    const mi = M_LONG.indexOf(m[3]) >= 0 ? M_LONG.indexOf(m[3]) : M_SHORT.indexOf(m[3]);
    const di = m[1] ? DAYS.indexOf(m[1]) : -1;
    if (mi >= 0 && (!m[1] || di >= 0)) return `${di >= 0 ? (en ? D_EN : D_AR)[di] + " " : ""}${m[2]} ${(en ? M_EN : M_AR)[mi]}${m[4] ?? ""}`;
  }
  return null;
}

/* ------------------------------------------------------------------ *
 *  Traduction du DOM : textes + attributs (placeholder, title, alt, aria-label, label)
 *  On mémorise le français d’origine pour pouvoir revenir à n’importe quelle langue.
 * ------------------------------------------------------------------ */
const seen = new WeakMap<Node, { fr: string; tr: string }>();
const seenAttr = new WeakMap<Element, Record<string, { fr: string; tr: string }>>();
const ATTRS = ["placeholder", "title", "alt", "aria-label"];

const tr = (fr: string, lang: Lang): string => {
  if (lang === "fr") return fr;
  const k = fr.trim();
  if (!k) return fr;
  const hit = T[k]?.[lang] ?? rule(k, lang);
  return hit ? fr.replace(k, hit) : fr;
};

export function translate(lang: Lang) {
  const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  let n: Node | null;
  while ((n = w.nextNode())) {
    const v = n.nodeValue || "";
    let r = seen.get(n);
    if (!r || v !== r.tr) r = { fr: v, tr: v };
    const nv = tr(r.fr, lang);
    if (nv !== v) n.nodeValue = nv;
    seen.set(n, { fr: r.fr, tr: nv });
  }
  document.body.querySelectorAll("[placeholder],[title],[alt],[aria-label],optgroup[label]").forEach(el => {
    const mem = seenAttr.get(el) || {};
    const names = el.tagName === "OPTGROUP" ? [...ATTRS, "label"] : ATTRS;
    for (const a of names) {
      const v = el.getAttribute(a);
      if (v === null) continue;
      let r = mem[a];
      if (!r || v !== r.tr) r = { fr: v, tr: v };
      const nv = tr(r.fr, lang);
      if (nv !== v) el.setAttribute(a, nv);
      mem[a] = { fr: r.fr, tr: nv };
    }
    seenAttr.set(el, mem);
  });
}

/** Traduit un texte français hors du DOM (ex. fenêtre native confirm()). */
export const tx = (fr: string): string => tr(fr, readLang());
export const readLang = (): Lang => (localStorage.getItem("rafiq_lang") as Lang) || "fr";
export function applyLang(lang: Lang) {
  document.documentElement.lang = lang;
  document.documentElement.dir = lang === "ar" ? "rtl" : "ltr";
  translate(lang);
}

/** Sélecteur de langue pour la page de connexion / inscription (avant d’être connecté). */
export function AuthLang() {
  const [lang, setL] = useState<Lang>(readLang);
  useEffect(() => {
    applyLang(lang);
    const mo = new MutationObserver(() => translate(lang));
    mo.observe(document.body, { childList: true, subtree: true, characterData: true });
    return () => mo.disconnect();
  }, [lang]);
  const items: [Lang, string][] = [["fr", "Français"], ["en", "English"], ["ar", "العربية"]];
  return <div style={{ position: "fixed", top: 12, insetInlineEnd: 12, zIndex: 50, display: "flex", gap: 6 }}>
    {items.map(([k, label]) => <button key={k} type="button" onClick={() => { localStorage.setItem("rafiq_lang", k); setL(k); }}
      style={{ padding: "6px 12px", borderRadius: 999, border: "1px solid #c9d6d1", background: k === lang ? "#173d5f" : "#fff", color: k === lang ? "#fff" : "#173d5f", cursor: "pointer", font: "inherit", fontSize: 13 }}>{label}</button>)}
  </div>;
}
