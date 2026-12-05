import { createApp } from './app'
const port = Number(process.env.PORT || 3000)
const {app} = createApp(process.env.DATABASE_PATH || './data/carecircle.sqlite')
app.listen(port,'0.0.0.0',() => console.log('CareCircle is listening on port ' + port))
