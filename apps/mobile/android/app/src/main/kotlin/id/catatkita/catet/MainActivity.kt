package id.catatkita.catet

import android.app.*
import android.appwidget.*
import android.content.*
import android.os.*
import android.hardware.biometrics.*
import android.speech.RecognizerIntent
import android.view.WindowManager
import android.widget.RemoteViews
import io.flutter.embedding.android.FlutterActivity
import io.flutter.embedding.engine.FlutterEngine
import io.flutter.plugin.common.MethodChannel
import com.google.mlkit.vision.common.InputImage
import com.google.mlkit.vision.text.TextRecognition
import com.google.mlkit.vision.text.latin.TextRecognizerOptions

private const val QUICK = "id.catatkita.catet.QUICK"
class QuickWidget:AppWidgetProvider(){
    override fun onUpdate(context:Context,manager:AppWidgetManager,ids:IntArray){
        val intent=Intent(context,MainActivity::class.java).setAction(QUICK)
        val views=RemoteViews(context.packageName,R.layout.quick_widget)
        views.setOnClickPendingIntent(R.id.quick,PendingIntent.getActivity(context,0,intent,PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT))
        manager.updateAppWidget(ids,views)
    }
}
class ReminderReceiver:BroadcastReceiver(){
    override fun onReceive(context:Context,intent:Intent){
        val notifications=context.getSystemService(NotificationManager::class.java)
        if(Build.VERSION.SDK_INT>=26)notifications.createNotificationChannel(NotificationChannel("plans","Jadwal Catet",NotificationManager.IMPORTANCE_DEFAULT))
        val launch=PendingIntent.getActivity(context,41,Intent(context,MainActivity::class.java),PendingIntent.FLAG_IMMUTABLE)
        val builder=if(Build.VERSION.SDK_INT>=26)Notification.Builder(context,"plans") else Notification.Builder(context)
        val notification=builder.setSmallIcon(android.R.drawable.ic_dialog_info).setContentTitle("Catet!")
            .setContentText("Ada jadwal yang perlu diperiksa. Buka rencana uangmu.")
            .setVisibility(Notification.VISIBILITY_PRIVATE).setAutoCancel(true).setContentIntent(launch).build()
        if(Build.VERSION.SDK_INT<33 || context.checkSelfPermission("android.permission.POST_NOTIFICATIONS")==0)notifications.notify(37,notification)
    }
}
class MainActivity:FlutterActivity(){
    private fun schedule(times:List<Long>){
        val alarm=getSystemService(AlarmManager::class.java)
        for(i in 0..59){
            val action=PendingIntent.getBroadcast(this,i,Intent(this,ReminderReceiver::class.java),PendingIntent.FLAG_IMMUTABLE)
            if(i<times.size)alarm.set(AlarmManager.RTC_WAKEUP,times[i],action) else alarm.cancel(action)
        }
    }
    override fun onRequestPermissionsResult(code:Int,permissions:Array<out String>,results:IntArray){
        if(code==2350)finishCall(results.firstOrNull()==0)
        else super.onRequestPermissionsResult(code,permissions,results)
    }
    private var pending:MethodChannel.Result?=null
    private var channel:MethodChannel?=null
    private fun finishCall(value:Any?){
        val reply=pending
        pending=null
        reply?.success(value)
    }
    override fun onNewIntent(intent:Intent){
        super.onNewIntent(intent)
        if(intent.action==QUICK)channel?.invokeMethod("quick",null)
    }
    override fun configureFlutterEngine(engine:FlutterEngine){
        super.configureFlutterEngine(engine)
        channel=MethodChannel(engine.dartExecutor.binaryMessenger,"catet/device")
        channel!!.setMethodCallHandler { call,result ->
            if(call.method=="initial"){
                result.success(intent.action==QUICK)
                if(intent.action==QUICK)intent.action=null
            }else if(call.method=="privacy"){
                if(call.arguments==true)window.addFlags(WindowManager.LayoutParams.FLAG_SECURE)
                else window.clearFlags(WindowManager.LayoutParams.FLAG_SECURE)
                result.success(null)
            }else if(pending!=null)result.error("busy","Tunggu proses sebelumnya",null)
            else{
                pending=result
                try{
                    when(call.method){
                        "readPayments"->finishCall(PaymentReader.drafts())
                        "paymentAccess"->{
                            startActivity(Intent(android.provider.Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS))
                            finishCall(true)
                        }
                        "unlock"->unlock()
                        "reminders"->{
                           schedule(call.arguments as List<Long>)
                           finishCall(true)
                        }
                        "allow"->if(Build.VERSION.SDK_INT>=33&&checkSelfPermission("android.permission.POST_NOTIFICATIONS")!=0)requestPermissions(arrayOf("android.permission.POST_NOTIFICATIONS"),2350)
                           else finishCall(getSystemService(NotificationManager::class.java).areNotificationsEnabled())
                        "speech"->startActivityForResult(Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH).apply{
                            putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL,RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
                            putExtra(RecognizerIntent.EXTRA_LANGUAGE,"id-ID")
                            putExtra(RecognizerIntent.EXTRA_PREFER_OFFLINE,true)
                        },2341)
                        "scan"->startActivityForResult(Intent(Intent.ACTION_OPEN_DOCUMENT).apply{
                            type="image/*"
                            addCategory(Intent.CATEGORY_OPENABLE)
                        },2342)
                        else->{pending=null;result.notImplemented()}
                    }
                }catch(e:Exception){finishCall(null)}
            }
        }
    }
    @Suppress("DEPRECATION")
    private fun unlock(){
        val manager=getSystemService(KeyguardManager::class.java)
        if(!manager.isDeviceSecure){finishCall(false);return}
        if(Build.VERSION.SDK_INT>=30){
            val prompt=BiometricPrompt.Builder(this).setTitle("Buka Catet!")
                .setAllowedAuthenticators(BiometricManager.Authenticators.BIOMETRIC_STRONG or BiometricManager.Authenticators.DEVICE_CREDENTIAL).build()
            prompt.authenticate(CancellationSignal(),mainExecutor,object:BiometricPrompt.AuthenticationCallback(){
                override fun onAuthenticationSucceeded(r:BiometricPrompt.AuthenticationResult){finishCall(true)}
                override fun onAuthenticationError(code:Int,msg:CharSequence){finishCall(false)}
            })
        }else startActivityForResult(manager.createConfirmDeviceCredentialIntent("Buka Catet!",null),2343)
    }
    @Deprecated("Activity result")
    override fun onActivityResult(requestCode:Int,resultCode:Int,data:Intent?){
        if(requestCode !in 2341..2343){super.onActivityResult(requestCode,resultCode,data);return}
        if(resultCode!=RESULT_OK){finishCall(null);return}
        when(requestCode){
            2343->finishCall(true)
            2341->finishCall(data?.getStringArrayListExtra(RecognizerIntent.EXTRA_RESULTS)?.firstOrNull())
            2342->{
                val uri=data?.data
                if(uri==null||uri.scheme!="content"){finishCall(null);return}
                Thread{
                    try{
                        val image=InputImage.fromFilePath(this,uri)
                        val client=TextRecognition.getClient(TextRecognizerOptions.DEFAULT_OPTIONS)
                        client.process(image).addOnSuccessListener{finishCall(it.text)}.addOnFailureListener{finishCall(null)}.addOnCompleteListener{client.close()}
                    }catch(e:Exception){runOnUiThread{finishCall(null)}}
                }.start()
            }
        }
    }
}